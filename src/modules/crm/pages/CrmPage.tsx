import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { createCampaign, createLead, listCampaigns, listLeads, updateLead } from '@/shared/api/adminApi'
import {
  CAMPAIGN_CHANNEL_OPTIONS,
  LEAD_SOURCE_OPTIONS,
  LEAD_STAGE_OPTIONS,
} from '@/shared/data/formOptions'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Input } from '@/shared/components/ui/Input'
import { Select } from '@/shared/components/ui/Select'
import { Textarea } from '@/shared/components/ui/Textarea'
import { Button } from '@/shared/components/ui/Button'
import { Badge } from '@/shared/components/ui/Badge'
import { formatDate } from '@/shared/utils/format'
import { getApiErrorMessage } from '@/shared/api/http'
import { useState } from 'react'

export function CrmPage() {
  const qc = useQueryClient()
  const [error, setError] = useState('')

  const { data: leads = [] } = useQuery({ queryKey: ['leads'], queryFn: listLeads })
  const { data: campaigns = [] } = useQuery({ queryKey: ['campaigns'], queryFn: listCampaigns })

  const leadForm = useForm({
    defaultValues: {
      name: '',
      phone: '',
      email: '',
      company: '',
      source: 'walk-in',
      stage: 'new',
      expectedValue: undefined as number | undefined,
      nextFollowUp: '',
      assignedTo: '',
      notes: '',
    },
  })

  const campaignForm = useForm({
    defaultValues: {
      name: '',
      channel: 'sms',
      message: '',
      audience: 'all',
      scheduledAt: '',
      segmentFilter: '',
      offerCode: '',
    },
  })

  const createLeadMut = useMutation({
    mutationFn: createLead,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leads'] })
      leadForm.reset({
        name: '',
        phone: '',
        email: '',
        company: '',
        source: 'walk-in',
        stage: 'new',
        expectedValue: undefined,
        nextFollowUp: '',
        assignedTo: '',
        notes: '',
      })
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const createCampMut = useMutation({
    mutationFn: createCampaign,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['campaigns'] })
      campaignForm.reset()
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const advanceLead = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: string }) => updateLead(id, { stage }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['leads'] }),
  })

  return (
    <div>
      <PageHeader title="CRM" subtitle="Leads pipeline and outbound campaigns." />

      {error && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
      )}

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <Card title="New lead">
          <form
            className="space-y-2"
            onSubmit={leadForm.handleSubmit((v) =>
              createLeadMut.mutate({
                name: v.name,
                phone: v.phone,
                email: v.email || undefined,
                company: v.company || undefined,
                source: v.source,
                stage: v.stage,
                expectedValue: v.expectedValue ? Number(v.expectedValue) : undefined,
                nextFollowUp: v.nextFollowUp || undefined,
                assignedTo: v.assignedTo || undefined,
                notes: v.notes,
              }),
            )}
          >
            <Input label="Name" {...leadForm.register('name', { required: true })} />
            <Input label="Phone" {...leadForm.register('phone', { required: true })} />
            <Input label="Email" {...leadForm.register('email')} />
            <Input label="Company" {...leadForm.register('company')} />
            <Select label="Source" options={LEAD_SOURCE_OPTIONS} {...leadForm.register('source')} />
            <Select label="Stage" options={LEAD_STAGE_OPTIONS} {...leadForm.register('stage')} />
            <Input label="Expected value" type="number" step="0.01" {...leadForm.register('expectedValue')} />
            <Input label="Next follow-up" type="date" {...leadForm.register('nextFollowUp')} />
            <Input label="Assigned to" {...leadForm.register('assignedTo')} />
            <Textarea label="Notes" {...leadForm.register('notes')} />
            <Button type="submit" disabled={createLeadMut.isPending}>
              Add lead
            </Button>
          </form>
        </Card>
        <Card title="New campaign">
          <form
            className="space-y-2"
            onSubmit={campaignForm.handleSubmit((v) =>
              createCampMut.mutate({
                name: v.name,
                channel: v.channel,
                message: v.message,
                audience: v.audience,
                scheduledAt: v.scheduledAt ? new Date(v.scheduledAt).toISOString() : undefined,
                segmentFilter: v.segmentFilter || undefined,
                offerCode: v.offerCode || undefined,
              }),
            )}
          >
            <Input label="Name" {...campaignForm.register('name', { required: true })} />
            <Select label="Channel" options={CAMPAIGN_CHANNEL_OPTIONS} {...campaignForm.register('channel')} />
            <Input label="Audience" {...campaignForm.register('audience')} />
            <Input label="Scheduled at" type="datetime-local" {...campaignForm.register('scheduledAt')} />
            <Input label="Segment filter" {...campaignForm.register('segmentFilter')} />
            <Input label="Offer code" {...campaignForm.register('offerCode')} />
            <Textarea label="Message" rows={3} {...campaignForm.register('message', { required: true })} />
            <Button type="submit" disabled={createCampMut.isPending}>
              Create campaign
            </Button>
          </form>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Leads">
          <ul className="divide-y divide-steel-100 text-sm">
            {leads.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-medium">{l.name}</p>
                  <p className="text-xs text-steel-500">
                    {l.phone} · {l.source}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone="blue">{l.stage}</Badge>
                  {l.stage === 'new' && (
                    <Button size="sm" variant="secondary" onClick={() => advanceLead.mutate({ id: l.id, stage: 'contacted' })}>
                      Contacted
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Campaigns">
          <ul className="divide-y divide-steel-100 text-sm">
            {campaigns.map((c) => (
              <li key={c.id} className="py-3">
                <p className="font-medium">{c.name}</p>
                <p className="text-xs text-steel-500">
                  {c.channel} · {c.sentCount} sent · {formatDate(c.createdAt)}
                </p>
                <p className="mt-1 text-steel-600">{c.message}</p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}
