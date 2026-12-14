import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { VariantDraft } from '../schemas'
import { VariantFields } from './VariantFields'

afterEach(cleanup)

const draft = (over: Partial<VariantDraft> = {}): VariantDraft => ({
  key: 'k1', name: '', price: '', cost: '', sizeText: '', sizeUnit: 'g', is_active: true, ...over,
})

function show(v: VariantDraft) {
  const onChange = vi.fn()
  render(<VariantFields variant={v} isFirst isLast onChange={onChange} onRemove={() => {}} onDuplicate={() => {}} onMove={() => {}} />)
  return onChange
}

describe('VariantFields: unit "Size" (clothing)', () => {
  it('offers XS to 6XL once the unit is "Size", and the choice becomes the name', () => {
    const onChange = show(draft())
    fireEvent.change(screen.getByLabelText('Unit'), { target: { value: 'size' } })
    const sizes = screen.getByLabelText('Size') as HTMLSelectElement
    expect([...sizes.options].map((o) => o.text)).toEqual(['Choose', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL', '6XL'])
    expect(screen.queryByLabelText('Name (optional)')).toBeNull()
    fireEvent.change(sizes, { target: { value: 'M' } })
    expect(onChange).toHaveBeenLastCalledWith({ name: 'M', sizeText: '' })
  })

  it('opens a saved clothing variant in size mode, and going back to a unit clears the clothing name', () => {
    const onChange = show(draft({ name: 'XL' }))
    expect((screen.getByLabelText('Unit') as HTMLSelectElement).value).toBe('size')
    expect((screen.getByLabelText('Size') as HTMLSelectElement).value).toBe('XL')
    fireEvent.change(screen.getByLabelText('Unit'), { target: { value: 'kg' } })
    expect(onChange).toHaveBeenLastCalledWith({ sizeUnit: 'kg', name: '' })
    expect(screen.getByLabelText('Name (optional)')).toBeTruthy()
  })

  it('leaves normal units alone', () => {
    show(draft({ name: 'Retail', sizeText: '500' }))
    expect((screen.getByLabelText('Unit') as HTMLSelectElement).value).toBe('g')
    expect(screen.getByLabelText('Name (optional)')).toBeTruthy()
  })
})
