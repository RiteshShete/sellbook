import { useSearchParams } from 'react-router-dom'
import { Page } from '../../app/Page'
import { Tip } from '../onboarding/Tip'
import { OrderListView } from './components/OrderListView'
import { isOrderTab } from './pipeline'

/** Orders (a main tab): Ready (the hand-over list, default), Delivered, Cancelled. Search by name, phone, order or bill no. looks through every status. */
export function AllOrdersPage() {
  const [params, setParams] = useSearchParams()
  const raw = params.get('tab')
  const tab = isOrderTab(raw) ? raw : 'ready'

  return (
    <Page title="Orders" menu>
      <div className="mb-3">
        <Tip id="orders" text="tip.orders" />
      </div>
      <OrderListView
        tab={tab}
        autoFocusSearch={params.get('search') === '1'}
        onTab={(t) => setParams(t === 'ready' ? {} : { tab: t }, { replace: true })}
      />
    </Page>
  )
}
