import type { ReactNode } from 'react'
import { addMoney, formatINR } from '../../../lib/money'
import { BILL_TERMS_LINE } from '../../legal/terms'
import { itemVariantLabel } from '../../orders/schemas'
import type { BillSource } from '../schemas'
import { BILL_FONT, BILL_HEAD_FONT } from './billFonts'

/** Figma 852:146 is 322 px wide; every size below is that design's own px value (renderBill scales the picture up). */
export const BILL_WIDTH = 322

/** The printer-body colour around the paper. renderBill paints the PNG with it so the notches in the paper edge show. */
export const BILL_FRAME_BG = '#e2dac2'

export interface BillData {
  source: BillSource
  billNo: string
  /** "10 Oct 2026": the day the bill is made. */
  date: string
  shop: {
    name: string
    address: string
    phone: string
    footer: string | null
    upiId: string | null
  }
  /** data: URLs (never remote URLs, so the canvas is not tainted). */
  logo: string | null
  /** The pay QR: drawn per order (dynamic, carries the amount) or the uploaded image. Null: none. */
  qr: string | null
  /** The order is already paid: show PAID, no QR. */
  paid: boolean
}

const ink = 'text-[#0a0a0a]'
const muted = 'text-[#6a6a6a]'
const label = 'text-[#6b7381]'
const head = { fontFamily: BILL_HEAD_FONT }

/** Row of paper-punch circles in the frame colour (Figma "Frame 1618873341": 10 px circles every 10 px). */
function Scallops({ id, className }: { id: string; className: string }) {
  return (
    <svg aria-hidden="true" width="100%" height="10" className={className}>
      <defs>
        <pattern id={id} width="10" height="10" x="-13" patternUnits="userSpaceOnUse">
          <circle cx="5" cy="5" r="5" fill={BILL_FRAME_BG} />
        </pattern>
      </defs>
      <rect width="100%" height="10" fill={`url(#${id})`} />
    </svg>
  )
}

function Meta({ title, value, align }: { title: string; value: string; align: 'start' | 'center' }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1 ${align === 'center' ? 'items-center' : 'items-start'}`}>
      <p className={`text-[8px] leading-[8px] ${label}`}>{title}</p>
      <p className={`max-w-[100px] truncate text-[10px] font-semibold leading-[10px] text-black`}>{value}</p>
    </div>
  )
}

const dashed = {
  backgroundImage: 'repeating-linear-gradient(90deg,#e2e5ea 0 1.1px,transparent 1.1px 2.3px)',
}

function Line() {
  return <div className="h-[0.45px] w-full bg-[#e2e5ea]" />
}

/** One priced line: name (+ size) on the left, "qty × price" and the line total on the right. */
function Row({ name, sub, note, value }: { name: string; sub?: string; note?: string; value: ReactNode }) {
  return (
    <div style={head} className="flex items-center justify-between gap-2">
      <div className="min-w-0 flex-1">
        <p className={`break-words text-[12px] leading-[16px] ${ink}`}>{name}</p>
        {sub && <p className={`text-[10px] leading-[20px] ${muted}`}>{sub}</p>}
      </div>
      <div className="flex shrink-0 flex-col items-end">
        {note && <p className={`text-[10px] leading-[15px] ${muted}`}>{note}</p>}
        <p className={`text-[12px] font-semibold leading-[18px] ${ink}`}>{value}</p>
      </div>
    </div>
  )
}

function PayPanel({ data }: { data: BillData }) {
  const { source: o, shop } = data
  return (
    <div style={head} className="mx-auto flex w-[231px] flex-col items-center gap-1 rounded-lg bg-[#faf5e9] px-0 py-[7px]">
      {data.paid ? (
        <p className="py-10 text-[24px] font-semibold text-[#2e7d32]">PAID</p>
      ) : data.qr ? (
        <>
          <p className={`text-[10px] font-semibold leading-[14px] ${ink}`}>Scan to pay</p>
          <img src={data.qr} alt={`QR code to pay ${formatINR(o.total)}`} className="h-[111px] w-[111px] rounded-[9px] object-contain" />
        </>
      ) : (
        <p className={`py-8 text-[14px] font-semibold ${ink}`}>Amount due</p>
      )}
      {shop.upiId && !data.paid && (
        <p className={`text-[10px] font-semibold leading-[20px] ${muted}`}>UPI: {shop.upiId}</p>
      )}
    </div>
  )
}

/**
 * The bill image, built from Figma 852:146: shop logo (or shop name) on top, a punched line, the pay QR, details,
 * lines, total bar and the terms. Fixed width and fixed colours (never theme tokens); rendered off-screen.
 */
export function BillTemplate({ data }: { data: BillData }) {
  const { source: o, shop } = data
  const subtotal = addMoney(...o.items.map((i) => i.line_total))
  const deliveryFee = o.delivery_fee ?? 0
  const freeDelivery = o.fulfilment === 'delivery' && o.delivery_fee === 0
  // Offers are already in the unit prices; this only tells the customer how much they saved.
  const saved = addMoney(...o.items.map((i) => (i.list_price != null && i.list_price > i.unit_price ? (i.list_price - i.unit_price) * i.quantity : 0)))
  const extra = (title: string, value: ReactNode) => (
    <>
      <Row name={title} value={value} />
      <Line />
    </>
  )
  return (
    <div
      style={{ width: BILL_WIDTH, fontFamily: BILL_FONT, backgroundColor: BILL_FRAME_BG }}
      className="px-[28px] pb-2 [font-variant-numeric:tabular-nums]"
    >
      <div className="relative overflow-hidden bg-[#fffaf0]">
        <header className="flex flex-col items-center gap-0.5 px-4 pb-3 pt-3">
          {data.logo ? (
            <img src={data.logo} alt="" className="h-[30px] w-auto max-w-[121px] object-contain" />
          ) : (
            <p style={head} className="max-w-full truncate text-[21.4px] font-medium leading-[30.5px] text-black">
              {shop.name || 'Bill'}
            </p>
          )}
          {(shop.phone || shop.address) && (
            <p className={`whitespace-pre-line text-center text-[8px] leading-[10px] ${label}`}>
              {[shop.phone && `Ph: ${shop.phone}`, shop.address].filter(Boolean).join('\n')}
            </p>
          )}
        </header>
        <Scallops id="bill-scallop-top" className="block" />

        <div className="flex flex-col gap-[13px] px-[9px] pb-4 pt-3">
          <PayPanel data={data} />
          <div className="flex flex-col gap-[2px]">
            <div className="flex flex-col gap-[13px]">
              <div className="flex items-center justify-between gap-2">
                <Meta title="Bill" value={data.billNo} align="start" />
                <Meta title="Date" value={data.date} align="center" />
                <Meta title="Customer" value={o.customer_name} align="center" />
                <Meta title="Items" value={String(o.items.length)} align="center" />
              </div>
              <div style={dashed} className="h-[0.45px] w-full" />
            </div>
            <div className="flex flex-col">
              {o.items.map((i) => (
                <div key={i.id}>
                  <Row
                    name={i.product_name}
                    sub={itemVariantLabel(i)}
                    note={`${i.quantity} × ${formatINR(i.unit_price)}`}
                    value={formatINR(i.line_total)}
                  />
                  <Line />
                </div>
              ))}
              {(o.discount > 0 || deliveryFee > 0) && extra('Subtotal', formatINR(subtotal))}
              {deliveryFee > 0 && extra('Delivery', formatINR(deliveryFee))}
              {freeDelivery && extra('Delivery', <span className="text-[#70780e]">Free</span>)}
              {o.discount > 0 && extra('Discount', `− ${formatINR(o.discount)}`)}
              <div className="pt-[10px]">
                <div className="flex h-[26.3px] items-center justify-between rounded-[4px] bg-[#cbd810] px-2 font-bold text-black">
                  <span className="text-[10px] leading-[10px]">Total</span>
                  <span className="text-[10.9px] leading-[14px]">{formatINR(o.total)}</span>
                </div>
              </div>
              {saved > 0 && (
                <p className={`pt-1 text-right text-[8px] leading-[10px] ${label}`}>You saved {formatINR(saved)} with offers</p>
              )}
            </div>
          </div>
        </div>

        <footer className="flex flex-col items-center gap-1 px-5 pb-4 text-center">
          <p className="whitespace-pre-line text-[8px] leading-[10px] tracking-[-0.3px] text-black">
            {shop.footer || 'Thank you for your purchase. Hope you visit us again'}
          </p>
          <p className={`text-[5.35px] leading-[6.9px] tracking-[-0.05px] ${label}`}>{BILL_TERMS_LINE}</p>
        </footer>
        <Scallops id="bill-scallop-end" className="absolute inset-x-0 -bottom-[5px]" />
      </div>
    </div>
  )
}
