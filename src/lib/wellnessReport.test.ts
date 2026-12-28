import { it, expect } from 'vitest';
import { wellnessProgress } from './wellnessReport';
it('reports all five real wellness values',()=>{
 expect(wellnessProgress({date:'2026-12-24',glasses:3,water_goal:8,steps:4000,step_goal:10000,sleep_hours:7.5,meditation_minutes:10,medication_taken:1,medication_total:2})).toEqual(['3 / 8 glasses','4,000 / 10,000 steps','7.5 hours logged','10 min today','1 / 2 doses taken']);
});
