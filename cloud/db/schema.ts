import {sqliteTable,integer,text} from 'drizzle-orm/sqlite-core';

export const assignments = sqliteTable('assignments',{
  id:text('id').primaryKey(),
  owner:text('owner').notNull(),
  partner:text('partner'),
  invite:text('invite').unique(),
  inviteUntil:integer('inviteUntil'),
  title:text('title').notNull(),
  q:text('q').notNull(),
  w:text('w').notNull(),
  qlink:text('qlink').unique(),
  wlink:text('wlink').unique(),
  qtime:integer('qtime'),
  wtime:integer('wtime'),
  qanswers:text('qanswers'),
  wanswers:text('wanswers'),
  details:text('details').notNull(),
  created:integer('created').notNull(),
  expires:integer('expires').notNull(),
  revision:integer('revision').notNull().default(1),
  review:text('review'),
  active:integer('active').notNull().default(1),
  mac:text('mac').unique()
});
export const pairing = sqliteTable('pairing',{
  owner:text('owner').primaryKey(),
  code:text('code').notNull().unique(),
  expiry:integer('expiry').notNull()
});
