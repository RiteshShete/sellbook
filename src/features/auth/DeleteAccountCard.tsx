import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { Button, ConfirmDialog, toast } from '../../components/ui'
import { throwIfError } from '../../lib/dbError'
import { useAuth } from './useAuth'

/**
 * Withdraw consent: asks for the account to be deleted. It only files the request (the same one customers file);
 * a shop account is erased by hand because bills and pictures live in Storage (docs/ACCOUNT_ERASURE.md).
 */
export function DeleteAccountCard() {
  const { client } = useAuth()
  const [open, setOpen] = useState(false)
  const ask = useMutation({
    mutationFn: async () => throwIfError((await client.rpc('request_account_deletion')).error),
    onSuccess: () => {
      setOpen(false)
      toast.success('Request received. We will contact you on your sign-in email or number.')
    },
  })
  return (
    <section className="flex flex-col gap-2 rounded-2xl bg-surface-2 p-4">
      <h2 className="font-display text-xl">Withdraw consent and delete my account</h2>
      <p className="text-sm text-muted">
        You can take back your consent at any time. We then delete your account and your shop&apos;s data, except what
        the law makes us keep. Download your data first (Your plan, Download my data).
      </p>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Delete my account
      </Button>
      <ConfirmDialog
        open={open}
        title="Delete your account?"
        message="This sends a request. Your shop and its orders will be deleted for good once we confirm it is you. Customers' bills you already shared stay with them."
        confirmLabel="Send the request"
        destructive
        busy={ask.isPending}
        onConfirm={() => ask.mutate()}
        onCancel={() => setOpen(false)}
      />
    </section>
  )
}
