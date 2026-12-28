import { describe, it, expect } from 'vitest';
import { pharmacyNextStage, pharmacyOrderPending } from './pharmacyProgress';
describe('pharmacy order controls', () => {
 it('never advances or counts a cancelled order as pending',()=>{expect(pharmacyNextStage('cancelled')).toBeNull();expect(pharmacyOrderPending('cancelled')).toBe(false);});
 it('leaves dispatched orders to the handover-code delivery flow',()=>{expect(pharmacyNextStage('dispatched')).toBeNull();expect(pharmacyNextStage('delivered')).toBeNull();expect(pharmacyNextStage('confirmed')).toBe('dispatched');});
 it('starts with confirming a placed order',()=>{expect(pharmacyNextStage('placed')).toBe('confirmed');});
});
