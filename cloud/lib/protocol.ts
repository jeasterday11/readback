import {z} from 'zod';
export const common=['pre','post','key','cue','branch'];
export const fields=[...common,'window','action'];
export const captions:Record<string,string>={pre:'Pre-snap shell',post:'Shell at decision',key:'Route key',cue:'Key reaction',branch:'Route choice',window:'Throwing window',action:'QB decision'};
export const roleName=(role:string)=>role==='q'?'QB':'WR';
const plain=z.string().trim().min(1).max(230);
const pin=z.object({x:z.number().min(0).max(100),y:z.number().min(0).max(100),i:z.number().int().nonnegative().nullable().optional()});
export const setupSchema=z.object({title:plain.max(90),q:plain.max(60),w:plain.max(60),days:z.number().int().min(1).max(14).default(7)});
export const repSchema=z.object({
 id:plain.max(100),name:plain,tag:plain,ask:plain.max(460),width:z.number().positive().max(4000),height:z.number().positive().max(4000),
 board:z.number().int().min(0).max(2).nullish(),sample:z.boolean().optional(),angle:z.string().max(160).optional(),
 snap:z.number().min(0).max(18),cut:z.number().positive().max(18.2),sync:z.number().min(0).max(19).optional(),scale:z.number().min(.5).max(4).optional(),two:z.boolean(),
 options:z.record(z.array(plain).min(2).max(65)),spots:z.array(pin).max(150),
 staff:z.record(z.string().max(220)),alt:z.record(z.array(plain).max(65)).optional(),keys:z.array(pin).max(2),wr:pin.nullable(),
 visible:z.boolean(),confirmed:z.boolean(),rep:z.enum(['none','ok','miss','unclear']),drill:z.string().max(460).optional(),credit:z.string().max(650).optional()
});
export type Rep=z.infer<typeof repSchema>;
export const evaluation=z.object({play:plain,pins:z.array(pin).max(2),blocked:z.boolean().optional(),note:z.string().max(320).default(''),...Object.fromEntries(fields.map(k=>[k,plain.optional()]))});
export type Answer={play:string;pins:Rep['spots'];note:string;[key:string]:any};
export type Assignment={id:string;title:string;q:string;w:string;created:number;expires:number;qtime:number|null;wtime:number|null;active:number;owner:boolean;count:number;revision:number;shared:boolean;qlink?:string;wlink?:string;invite?:string;inviteUntil?:number;reps?:Rep[];items?:any[];review?:any[]};
