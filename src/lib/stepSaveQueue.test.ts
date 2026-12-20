import {describe,it,expect,vi} from 'vitest';
import {createStepSaveQueue} from './stepSaveQueue';
describe('step saving',()=>{
 it('batches detected steps into one save',async()=>{const save=vi.fn().mockResolvedValue(undefined);const q=createStepSaveQueue(save);q.add(4);q.add(3);await q.flush();expect(save).toHaveBeenCalledWith(7);expect(q.pending).toBe(0);});
 it('does not overlap writes or discard steps arriving during a save',async()=>{let finish!:()=>void;const save=vi.fn().mockImplementationOnce(()=>new Promise<void>(r=>finish=r)).mockResolvedValue(undefined);const q=createStepSaveQueue(save);q.add(4);const first=q.flush();q.add(2);expect(q.flush()).toBe(first);finish();await first;await q.flush();expect(save.mock.calls).toEqual([[4],[2]]);});
 it('drains the final sensor batch when stopped during a save',async()=>{let finish!:()=>void;const save=vi.fn().mockImplementationOnce(()=>new Promise<void>(r=>finish=r)).mockResolvedValue(undefined);const q=createStepSaveQueue(save);q.add(5);const running=q.flush();q.add(3);q.flush();finish();await running;expect(save.mock.calls).toEqual([[5],[3]]);expect(q.pending).toBe(0);});
 it('retains a failed batch for retry',async()=>{const save=vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined);const q=createStepSaveQueue(save);q.add(6);await expect(q.flush()).rejects.toThrow('offline');q.add(2);await q.flush();expect(save.mock.calls).toEqual([[6],[8]]);});
});
