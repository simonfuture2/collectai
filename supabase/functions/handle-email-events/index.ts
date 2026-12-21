import { createEmailWebhookHandler } from 'npm:@lovable.dev/email-js@0.17.0'
import { createClient } from 'npm:@supabase/supabase-js@2'

const db = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
)

const handler = createEmailWebhookHandler({
  apiKey: Deno.env.get('LOVABLE_API_KEY')!,
  on: {
    'email.unsubscribed': async (event) => {
      const email = event.data.recipient.toLowerCase()
      const { error: suppressionError } = await db.from('suppressed_emails').upsert(
        { email, reason: 'unsubscribe', metadata: null },
        { onConflict: 'email' },
      )
      if (suppressionError) {
        console.error('Failed to record unsubscribe', {
          code: suppressionError.code,
          message: suppressionError.message,
          event_id: event.event_id,
        })
        throw suppressionError
      }

      const { error: leadsError } = await db.from('agent_leads')
        .update({ do_not_contact: true, status: 'do_not_contact' })
        .ilike('email', email)
      if (leadsError) {
        console.error('Failed to update unsubscribed leads', {
          code: leadsError.code,
          message: leadsError.message,
          event_id: event.event_id,
        })
        throw leadsError
      }
    },
  },
})

Deno.serve((req) => handler(req))
