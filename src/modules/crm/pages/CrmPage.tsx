import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import {
  createCampaign,
  createLead,
  deleteCampaign,
  deleteLead,
  getLead,
  listCampaigns,
  listLeads,
  updateCampaign,
  updateLead,
} from '@/shared/api/adminApi'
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
import { MediaAttachments } from '@/shared/components/media/MediaAttachments'
import { useEffect, useState } from 'react'
import { usePermissions } from '@/shared/hooks/usePermissions'

export function CrmPage() {
  const qc = useQueryClient()
  const { can } = usePermissions()
  const canWrite = can('crm:write')
  const [error, setError] = useState('')
  const [mediaCampaignId, setMediaCampaignId] = useState<string | null>(null)
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null)
  const [editingCampaignId, setEditingCampaignId] = useState<string | null>(null)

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

  const { data: selectedLead } = useQuery({
    queryKey: ['lead', selectedLeadId],
    queryFn: () => getLead(selectedLeadId!),
    enabled: Boolean(selectedLeadId),
  })

  type LeadDetailValues = {
    name: string
    phone: string
    email: string
    company: string
    source: string
    stage: string
    expectedValue?: number
    nextFollowUp: string
    assignedTo: string
    notes: string
  }

  const detailForm = useForm<LeadDetailValues>({
    defaultValues: {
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
    },
  })

  useEffect(() => {
    if (!selectedLead) return
    detailForm.reset({
      name: selectedLead.name,
      phone: selectedLead.phone,
      email: selectedLead.email ?? '',
      company: selectedLead.company ?? '',
      source: selectedLead.source,
      stage: selectedLead.stage,
      expectedValue: selectedLead.expectedValue,
      nextFollowUp: selectedLead.nextFollowUp?.slice(0, 10) ?? '',
      assignedTo: selectedLead.assignedTo ?? '',
      notes: selectedLead.notes ?? '',
    })
  }, [selectedLead, detailForm])

  const removeLead = useMutation({
    mutationFn: deleteLead,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['leads'] })
      setSelectedLeadId(null)
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const removeCampaign = useMutation({
    mutationFn: deleteCampaign,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['campaigns'] })
      setEditingCampaignId(null)
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const patchCampaign = useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string
      patch: Parameters<typeof updateCampaign>[1]
    }) => updateCampaign(id, patch),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['campaigns'] })
      setEditingCampaignId(null)
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const saveLead = useMutation({
    mutationFn: (vals: LeadDetailValues) =>
      updateLead(selectedLeadId!, {
        name: vals.name,
        phone: vals.phone,
        email: vals.email || undefined,
        company: vals.company || undefined,
        source: vals.source,
        stage: vals.stage,
        expectedValue: vals.expectedValue ? Number(vals.expectedValue) : undefined,
        nextFollowUp: vals.nextFollowUp || undefined,
        assignedTo: vals.assignedTo || undefined,
        notes: vals.notes,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['leads'] })
      void qc.invalidateQueries({ queryKey: ['lead', selectedLeadId] })
    },
    onError: (e) => setError(getApiErrorMessage(e)),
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
        <div className="space-y-4">
          <Card title="Leads">
            <ul className="divide-y divide-steel-100 text-sm">
              {leads.map((l) => (
                <li
                  key={l.id}
                  className={`flex cursor-pointer flex-wrap items-center justify-between gap-2 py-3 ${
                    selectedLeadId === l.id ? 'bg-steel-50 -mx-2 px-2 rounded' : ''
                  }`}
                  onClick={() => setSelectedLeadId(l.id)}
                >
                  <div>
                    <p className="font-medium">{l.name}</p>
                    <p className="text-xs text-steel-500">
                      {l.phone} · {l.source}
                    </p>
                  </div>
                  <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    <Badge tone="blue">{l.stage}</Badge>
                    {canWrite && l.stage === 'new' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => advanceLead.mutate({ id: l.id, stage: 'contacted' })}
                      >
                        Contacted
                      </Button>
                    )}
                    {canWrite && (
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={removeLead.isPending}
                        onClick={() => {
                          if (confirm(`Delete lead ${l.name}?`)) removeLead.mutate(l.id)
                        }}
                      >
                        Delete
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          {selectedLeadId && selectedLead && (
            <Card title={`Lead — ${selectedLead.name}`}>
              <form
                className="space-y-2"
                onSubmit={detailForm.handleSubmit((v) => saveLead.mutate(v))}
              >
                <Input label="Name" {...detailForm.register('name', { required: true })} />
                <Input label="Phone" {...detailForm.register('phone', { required: true })} />
                <Input label="Email" {...detailForm.register('email')} />
                <Input label="Company" {...detailForm.register('company')} />
                <Select label="Source" options={LEAD_SOURCE_OPTIONS} {...detailForm.register('source')} />
                <Select label="Stage" options={LEAD_STAGE_OPTIONS} {...detailForm.register('stage')} />
                <Input
                  label="Expected value"
                  type="number"
                  step="0.01"
                  {...detailForm.register('expectedValue')}
                />
                <Input label="Next follow-up" type="date" {...detailForm.register('nextFollowUp')} />
                <Input label="Assigned to" {...detailForm.register('assignedTo')} />
                <Textarea label="Notes" {...detailForm.register('notes')} />
                {canWrite && (
                  <>
                    <Button type="submit" disabled={saveLead.isPending}>
                      {saveLead.isPending ? 'Saving…' : 'Save lead'}
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      disabled={removeLead.isPending}
                      onClick={() => {
                        if (confirm('Delete this lead?')) removeLead.mutate(selectedLeadId)
                      }}
                    >
                      Delete lead
                    </Button>
                  </>
                )}
              </form>
            </Card>
          )}
        </div>
        <Card title="Campaigns">
          <ul className="divide-y divide-steel-100 text-sm">
            {campaigns.map((c) => (
              <li key={c.id} className="py-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{c.name}</p>
                    <p className="text-xs text-steel-500">
                      {c.channel} · {c.sentCount} sent · {formatDate(c.createdAt)}
                    </p>
                    <p className="mt-1 text-steel-600">{c.message}</p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {canWrite && (
                      <Button
                        size="sm"
                        variant="secondary"
                        type="button"
                        onClick={() =>
                          setEditingCampaignId((id) => (id === c.id ? null : c.id))
                        }
                      >
                        {editingCampaignId === c.id ? 'Close edit' : 'Edit'}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="secondary"
                      type="button"
                      onClick={() =>
                        setMediaCampaignId((id) => (id === c.id ? null : c.id))
                      }
                    >
                      Attachments
                    </Button>
                    {canWrite && (
                      <Button
                        size="sm"
                        variant="danger"
                        type="button"
                        disabled={removeCampaign.isPending}
                        onClick={() => {
                          if (confirm(`Delete campaign ${c.name}?`)) {
                            removeCampaign.mutate(c.id)
                          }
                        }}
                      >
                        Delete
                      </Button>
                    )}
                  </div>
                </div>
                {canWrite && editingCampaignId === c.id && (
                  <form
                    className="mt-3 space-y-2 rounded border border-steel-200 p-3"
                    onSubmit={(e) => {
                      e.preventDefault()
                      const fd = new FormData(e.currentTarget)
                      patchCampaign.mutate({
                        id: c.id,
                        patch: {
                          name: String(fd.get('name') ?? c.name),
                          message: String(fd.get('message') ?? c.message),
                          audience: String(fd.get('audience') ?? c.audience),
                          offerCode: String(fd.get('offerCode') ?? c.offerCode),
                        },
                      })
                    }}
                  >
                    <Input name="name" label="Name" defaultValue={c.name} />
                    <Input name="audience" label="Audience" defaultValue={c.audience} />
                    <Input name="offerCode" label="Offer code" defaultValue={c.offerCode} />
                    <Textarea name="message" label="Message" rows={2} defaultValue={c.message} />
                    <Button type="submit" size="sm" disabled={patchCampaign.isPending}>
                      Save campaign
                    </Button>
                  </form>
                )}
                {mediaCampaignId === c.id && (
                  <div className="mt-3">
                    <MediaAttachments
                      entityType="campaign"
                      entityId={c.id}
                      label="Campaign attachments (optional)"
                      compact
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}
