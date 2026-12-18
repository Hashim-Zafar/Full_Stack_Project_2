import { Catalog, Item, Segment, Staff, localTime } from '../../shared/model';
const overlaps = (a: { start: number; end: number }, b: { start: number; end: number }) =>
  a.start < b.end && b.start < a.end;
export function onDuty(worker: Staff, day: string, block: Segment) {
  const hours = worker.hours[new Date(day).getUTCDay()];
  return (
    worker.skills.includes(block.category) &&
    hours &&
    hours.start <= block.start &&
    hours.end >= block.end &&
    !worker.leave.some((x) => x.date === day && overlaps(x, block))
  );
}
export function schedule(
  data: Catalog,
  date: string,
  items: Item[],
  start: number,
  busy: Segment[],
  now = localTime(),
) {
  if (date < now.date || (date === now.date && start <= now.minute) || start % 15 !== 0)
    return null;
  const result: Segment[] = [];
  for (const item of items) {
    const service = data.services.find((x) => x.id === item.service);
    const worker = data.team.find((x) => x.id === item.staff);
    if (!service || !worker) return null;
    const block = {
      ...item,
      start,
      end: start + service.duration,
      label: service.name,
      price: service.price,
      technician: worker.name,
      category: service.category,
    };
    if (
      !onDuty(worker, date, block) ||
      busy.some((x) => x.staff === worker.id && overlaps(x, block))
    )
      return null;
    result.push(block);
    start = block.end;
  }
  return result;
}
