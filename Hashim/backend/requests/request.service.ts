import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, gt, lt, or } from 'drizzle-orm';
import { z } from 'zod';
import { Database, InjectDb } from '../../../shared/db/database';
import { providers, requests, users, payments } from '../../../shared/db/schema';
import { parse, idSchema, positiveMoney, description } from '../../../shared/validation';
import { Profile } from '../../../Bilal/backend/auth/auth';
import { calculateSlots, localDate } from './availability';

const requestCreate = z.object({ providerId: idSchema, title:z.string().trim().min(3).max(160), description, budget:positiveMoney });
const quoteInput = z.object({ amount: positiveMoney, note:z.string().trim().max(2000), durationMinutes:z.number().int().min(30).max(480).multipleOf(30) });
const slotDate = z.iso.date().refine(d => d >= localDate(new Date()) && d <= localDate(new Date(Date.now()+90*86400000)), 'Choose a date within the next 90 days.');
const requestFields = { request: requests, providerName: providers.name, category: providers.category, providerUserId: providers.userId, customerName: users.name, payment: payments };
export async function participant(db: Database, id: string, userId: string) {
  const [result] = await db.select(requestFields).from(requests)
    .innerJoin(providers,eq(providers.id,requests.providerId)).innerJoin(users,eq(users.id,requests.customerId))
    .leftJoin(payments,eq(payments.requestId,requests.id)).where(eq(requests.id,parse(idSchema,id)));
  if (!result || (result.request.customerId!==userId && result.providerUserId!==userId)) throw new NotFoundException('Service request not found.');
  return result;
}
@Injectable()
export class RequestService {
  constructor(@InjectDb() private readonly db: Database) {}
  async create(profile: Profile, input: unknown) {
    if (profile.role !== 'customer') throw new ForbiddenException('Only customers request services.');
    const data = parse(requestCreate,input);
    const [provider] = await this.db.select().from(providers).where(and(eq(providers.id,data.providerId),eq(providers.active,true)));
    if (!provider) throw new NotFoundException('Provider unavailable.');
    const [created] = await this.db.insert(requests).values({ customerId:profile.id,...data }).returning();
    return created;
  }
  async list(profile: Profile) {
    const filter = profile.role==='customer' ? eq(requests.customerId,profile.id) : eq(providers.userId,profile.id);
    return this.db.select(requestFields).from(requests).innerJoin(providers,eq(providers.id,requests.providerId))
      .innerJoin(users,eq(users.id,requests.customerId)).leftJoin(payments,eq(payments.requestId,requests.id))
      .where(filter).orderBy(desc(requests.updatedAt)).limit(200);
  }
  detail(profile: Profile,id:string) { return participant(this.db,id,profile.id); }
  async quote(profile: Profile,id:string,input:unknown) {
    const data = parse(quoteInput,input);
    if (profile.role!=='provider') throw new ForbiddenException();
    return this.db.transaction(async tx => {
      const [row] = await tx.select().from(requests).where(eq(requests.id,parse(idSchema,id))).for('update');
      if (!row) throw new NotFoundException();
      const [provider] = await tx.select().from(providers).where(eq(providers.id,row.providerId));
      if (!provider || provider.userId!==profile.id) throw new NotFoundException();
      if (!['requested','quoted'].includes(row.status)) throw new ConflictException('This request is no longer open for a quote.');
      const [updated] = await tx.update(requests).set({status:'quoted',quoteAmount:data.amount,quoteNote:data.note,durationMinutes:data.durationMinutes,updatedAt:new Date()}).where(eq(requests.id,id)).returning();
      return updated;
    });
  }
  async accept(profile: Profile,id:string) {
    if (profile.role!=='customer') throw new ForbiddenException();
    const [updated] = await this.db.update(requests).set({status:'accepted',updatedAt:new Date()})
      .where(and(eq(requests.id,parse(idSchema,id)),eq(requests.customerId,profile.id),eq(requests.status,'quoted'))).returning();
    if (!updated) throw new ConflictException('No quotation to accept.');
    return updated;
  }
  private async blocked(db: Database, providerId:string, customerId:string, date:string, exclude?:string) {
    const start = new Date(date+'T00:00:00+05:00');
    const end = new Date(start.getTime()+86400000);
    const rows = await db.select({id:requests.id,startAt:requests.startAt,endAt:requests.endAt}).from(requests)
      .where(and(eq(requests.status,'scheduled'),or(eq(requests.providerId,providerId),eq(requests.customerId,customerId)),lt(requests.startAt,end),gt(requests.endAt,start)));
    return rows.filter(r=>r.id!==exclude && r.startAt && r.endAt).map(r=>({startAt:r.startAt!,endAt:r.endAt!}));
  }
  async availability(profile: Profile,id:string,dateInput:unknown) {
    const date = parse(slotDate,dateInput);
    const {request} = await participant(this.db,id,profile.id);
    if (!['accepted','scheduled'].includes(request.status) || !request.durationMinutes) throw new ConflictException('Accept a quote before scheduling.');
    const [provider] = await this.db.select().from(providers).where(eq(providers.id,request.providerId));
    return calculateSlots(date,request.durationMinutes,provider,await this.blocked(this.db,provider.id,request.customerId,date,request.id));
  }
  async schedule(profile: Profile,id:string,input:unknown) {
    if (profile.role!=='customer') throw new ForbiddenException();
    const { startAt } = parse(z.object({startAt:z.iso.datetime({offset:true})}),input);
    const start = new Date(startAt);
    const date = parse(slotDate,localDate(start));
    return this.db.transaction(async tx => {
      // Lock the request, then provider and customer. All scheduling uses the same lock order.
      const [row] = await tx.select().from(requests).where(and(eq(requests.id,parse(idSchema,id)),eq(requests.customerId,profile.id))).for('update');
      if (!row) throw new NotFoundException();
      if (!['accepted','scheduled'].includes(row.status) || !row.durationMinutes) throw new ConflictException('Accept a quotation first.');
      const [provider] = await tx.select().from(providers).where(eq(providers.id,row.providerId)).for('update');
      await tx.select({id:users.id}).from(users).where(eq(users.id,profile.id)).for('update');
      const available = calculateSlots(date,row.durationMinutes,provider,await this.blocked(tx,provider.id,profile.id,date,row.id))
        .find(slot=>slot.startAt.getTime()===start.getTime());
      if (!available) throw new ConflictException('That appointment is no longer available.');
      const [updated] = await tx.update(requests).set({status:'scheduled',...available,updatedAt:new Date()}).where(eq(requests.id,id)).returning();
      return updated;
    });
  }
  async pay(profile: Profile,id:string) {
    if (profile.role!=='customer') throw new ForbiddenException();
    return this.db.transaction(async tx => {
      const [row] = await tx.select().from(requests).where(and(eq(requests.id,parse(idSchema,id)),eq(requests.customerId,profile.id))).for('update');
      if (!row) throw new NotFoundException();
      if (row.status!=='scheduled' || !row.quoteAmount) throw new ConflictException('Schedule an appointment first.');
      await tx.insert(payments).values({requestId:id,amount:row.quoteAmount}).onConflictDoNothing();
      const [payment] = await tx.select().from(payments).where(eq(payments.requestId,id));
      return payment; // Simulated ledger only; no card or real funds.
    });
  }
  async finish(profile: Profile,id:string) {
    if (profile.role!=='provider') throw new ForbiddenException();
    return this.db.transaction(async tx => {
      await participant(tx,id,profile.id);
      const [row] = await tx.select().from(requests).where(eq(requests.id,id)).for('update');
      if (row.status!=='scheduled') throw new ConflictException('Only a scheduled service can be completed.');
      const [paid] = await tx.select().from(payments).where(and(eq(payments.requestId,id),eq(payments.status,'simulated_paid')));
      if (!paid) throw new ConflictException('The simulated payment must be recorded first.');
      const [updated] = await tx.update(requests).set({status:'completed',updatedAt:new Date()}).where(eq(requests.id,id)).returning();
      return updated;
    });
  }
  async cancel(profile: Profile,id:string,input:unknown) {
    const {reason} = parse(z.object({reason:z.string().trim().min(2).max(500)}),input);
    return this.db.transaction(async tx => {
      await participant(tx,id,profile.id);
      const [row] = await tx.select().from(requests).where(eq(requests.id,id)).for('update');
      if (['completed','cancelled'].includes(row.status)) throw new ConflictException('This request is already closed.');
      await tx.update(payments).set({status:'simulated_refunded'}).where(eq(payments.requestId,id));
      const [updated] = await tx.update(requests).set({status:'cancelled',cancellationReason:reason,updatedAt:new Date()}).where(eq(requests.id,id)).returning();
      return updated;
    });
  }
}
