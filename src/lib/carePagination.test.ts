import {describe,it,expect} from 'vitest';
import {readCarePages} from './carePagination';
describe('CareTrack complete history',()=>{
 it('reads beyond a lower server row cap without dropping doses',async()=>{const all=[1,2,3,4,5];const rows=await readCarePages((from,to)=>Promise.resolve({data:all.slice(from,Math.min(to+1,from+2)),error:null}),4);expect(rows).toEqual(all);});
 it('does not display partial progress after a failed page',async()=>{await expect(readCarePages(from=>Promise.resolve(from===0?{data:[1],error:null}:{data:null,error:new Error('offline')}))).rejects.toThrow('could not load');});
});
