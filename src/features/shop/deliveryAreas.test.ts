import { describe, expect, it } from 'vitest'
import { checkAreas, matchDistricts, type AreaDraft, type District } from './deliveryAreas'

const all: District[] = [
  { id: 1, name: 'Pune', state: 'Maharashtra' },
  { id: 2, name: 'Mumbai', state: 'Maharashtra' },
  { id: 3, name: 'Mumbai Suburban', state: 'Maharashtra' },
  { id: 4, name: 'Punch', state: 'Jammu And Kashmir' },
  { id: 5, name: 'Central Delhi', state: 'Delhi' },
]
const row = (over: Partial<AreaDraft> = {}): AreaDraft => ({ districtId: 1, name: 'Pune', state: 'Maharashtra', fee: '30', freeAbove: '', ...over })

describe('matchDistricts', () => {
  it('needs two letters', () => expect(matchDistricts(all, 'p', new Set())).toEqual([]))
  it('matches the name, best prefix first', () => {
    expect(matchDistricts(all, 'mum', new Set()).map((d) => d.id)).toEqual([2, 3])
    expect(matchDistricts(all, 'pun', new Set()).map((d) => d.id)).toEqual([4, 1])
  })
  it('matches the state and ignores case and extra spaces', () => {
    expect(matchDistricts(all, '  DELHI ', new Set()).map((d) => d.id)).toEqual([5])
    expect(matchDistricts(all, 'pune maha', new Set()).map((d) => d.id)).toEqual([1])
  })
  it('leaves out districts already in the list and respects the limit', () => {
    expect(matchDistricts(all, 'mum', new Set([2])).map((d) => d.id)).toEqual([3])
    expect(matchDistricts(all, 'ma', new Set(), 1)).toHaveLength(1)
  })
})

describe('checkAreas', () => {
  it('turns typed rupees into integer paise, empty free-above into null', () => {
    const r = checkAreas([row({ fee: '30', freeAbove: '500.50' }), row({ districtId: 2, fee: '' })], true)
    expect(r.rows).toEqual({})
    expect(r.payload).toEqual([
      { district_id: 1, fee: 3000, free_above: 50050 },
      { district_id: 2, fee: 0, free_above: null },
    ])
  })
  it('flags a bad charge or free-above on its own row and keeps the good rows', () => {
    const r = checkAreas([row({ fee: 'abc' }), row({ districtId: 2, freeAbove: 'x' }), row({ districtId: 3, freeAbove: '0' }), row({ districtId: 4, fee: '5001' }), row({ districtId: 5 })], true)
    expect(Object.keys(r.rows).sort()).toEqual(['1', '2', '3', '4'])
    expect(r.payload.map((p) => p.district_id)).toEqual([5])
  })
  it('refuses delivering nowhere', () => {
    expect(checkAreas([], false).list).toMatch(/at least one area/)
    expect(checkAreas([], true).list).toBeNull()
    expect(checkAreas([row()], false).list).toBeNull()
  })
})
