# Shared infrastructure

This folder will contain the single Drizzle database connection, schema export and reusable non-domain validation/error utilities. Feature schemas, controllers, services and frontend components remain in the three member folders. Avoid putting booking, salon or marketplace business logic here. All members coordinate changes to this directory, app/, server/, and dependency manifests.
