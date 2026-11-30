import { useSearchParams } from 'react-router-dom'
import { Page } from '../../app/Page'
import { Tip } from '../onboarding/Tip'
import { OrderListView } from './components/OrderListView'
import { isOrderTab } from './pipeline'

/** Orders (a main tab): every order, any status. Search by name, phone, order or bill no.; filter by status; Ready is the hand-over list. */
export function AllOrdersPage() {
  const [params, setParams] = useSearchParams()
  const raw = params.get('tab')
  const tab = isOrderTab(raw) ? raw : 'all'

  return (
    <Page title="Orders" menu>
      <div className="mb-3">
        <Tip id="orders" text="tip.orders" />
      </div>
      <OrderListView
        tab={tab}
        autoFocusSearch={params.get('search') === '1'}
        onTab={(t) => setParams(t === 'all' ? {} : { tab: t }, { replace: true })}
      />
    </Page>
  )
}
