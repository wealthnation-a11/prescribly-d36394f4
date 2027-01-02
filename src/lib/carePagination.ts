/** Read every permitted row, honoring a lower Cloud response cap. */
export async function readCarePages<T>(makePage:(from:number,to:number)=>PromiseLike<{data:T[]|null;error:unknown}>,pageSize=500):Promise<T[]>{
 const rows:T[]=[];let offset=0;
 while(true){const {data,error}=await makePage(offset,offset+pageSize-1);if(error)throw new Error('Your treatment history could not load. Please try again.');if(!data?.length)return rows;rows.push(...data);offset+=data.length;}
}
