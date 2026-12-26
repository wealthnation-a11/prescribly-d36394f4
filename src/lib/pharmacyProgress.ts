export const pharmacyNextStage = (status: string): 'confirmed' | 'dispatched' | null => status === 'placed' ? 'confirmed' : status === 'confirmed' ? 'dispatched' : null;
export const pharmacyOrderPending = (status: string) => !['delivered', 'cancelled'].includes(status);
