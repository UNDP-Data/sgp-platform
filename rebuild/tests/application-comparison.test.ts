import {describe,it,expect} from 'vitest';
import {applicationComparison} from '../shared/application-comparison';

describe('submitted application comparisons',()=>{
 it('compares changed, added and removed workplan and budget rows by stable identity',()=>{
  const before={title:'Original',workplan:[{id:'w1',title:'Nursery',cost:0},{id:'w2',title:'Visit',cost:500}],budget:[{id:'b1',category:'Materials',amount:500,currency:'USD'}],results:[{id:'r1',target:null}]};
  const after={title:'Revised',workplan:[{id:'w1',title:'Community nursery',cost:0},{id:'w3',title:'Training',cost:500}],budget:[{id:'b1',category:'Materials',amount:500,currency:'KES'}],results:[{id:'r1',target:0}]};
  const original=structuredClone(before),changes=applicationComparison(before,after);
  expect(changes).toContainEqual({section:'details',id:'',field:'title',before:'Original',after:'Revised'});
  expect(changes).toContainEqual({section:'workplan',id:'w2',field:'title',before:'Visit',after:undefined});
  expect(changes).toContainEqual({section:'workplan',id:'w3',field:'title',before:undefined,after:'Training'});
  expect(changes).toContainEqual({section:'budget',id:'b1',field:'currency',before:'USD',after:'KES'});
  expect(changes).toContainEqual({section:'results',id:'r1',field:'target',before:null,after:0});
  expect(changes.some(c=>c.id==='w1'&&c.field==='cost')).toBe(false);expect(before).toEqual(original);
 });
 it('does not report unchanged rows as changes because their display order differs',()=>{
  const rows=[{id:'1',amount:0},{id:'2',amount:20}];expect(applicationComparison({budget:rows},{budget:[...rows].reverse()})).toEqual([]);
 });
});
