import { useEffect, useState } from 'react'
import { useForm, type Resolver } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  createCustomer,
  getCustomerById,
  updateCustomer,
} from '@/shared/api/workshopApi'
import { getApiErrorMessage } from '@/shared/api/http'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Input } from '@/shared/components/ui/Input'
import { Select } from '@/shared/components/ui/Select'
import { Textarea } from '@/shared/components/ui/Textarea'
import { Button } from '@/shared/components/ui/Button'
import { Card } from '@/shared/components/ui/Card'
import {
  CONTACT_CHANNEL_OPTIONS,
  CUSTOMER_SOURCE_OPTIONS,
  LANGUAGE_OPTIONS,
} from '@/shared/data/formOptions'

const schema = z.object({
  firstName: z.string().min(1, 'Required'),
  secondName: z.string().min(1, 'Required'),
  mobile: z.string().min(8, 'Enter mobile'),
  whatsappSameAsMobile: z.boolean(),
  whatsapp: z.string(),
  email: z.string().email().or(z.literal('')),
  type: z.enum(['individual', 'corporate', 'fleet']),
  status: z.enum(['active', 'inactive', 'blacklisted']),
  notes: z.string(),
  tags: z.string(),
  companyName: z.string(),
  taxNumber: z.string(),
  nationalId: z.string(),
  alternatePhone: z.string(),
  address: z.string(),
  city: z.string(),
  creditLimit: z.coerce.number().optional(),
  preferredLanguage: z.string(),
  preferredContact: z.string(),
  source: z.string(),
})

type FormValues = z.infer<typeof schema>

const emptyDefaults: FormValues = {
  firstName: '',
  secondName: '',
  mobile: '',
  whatsappSameAsMobile: true,
  whatsapp: '',
  email: '',
  type: 'individual',
  status: 'active',
  notes: '',
  tags: '',
  companyName: '',
  taxNumber: '',
  nationalId: '',
  alternatePhone: '',
  address: '',
  city: '',
  creditLimit: undefined,
  preferredLanguage: 'en',
  preferredContact: 'mobile',
  source: 'walk-in',
}

export function CustomerFormPage() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [apiError, setApiError] = useState('')

  const { data: existing, isLoading } = useQuery({
    queryKey: ['customer', id],
    queryFn: () => getCustomerById(id!),
    enabled: isEdit,
  })

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema) as Resolver<FormValues>,
    defaultValues: emptyDefaults,
  })

  useEffect(() => {
    if (!existing) return
    reset({
      firstName: existing.firstName,
      secondName: existing.secondName,
      mobile: existing.mobile,
      whatsappSameAsMobile: existing.whatsappSameAsMobile,
      whatsapp: existing.whatsapp || '',
      email: existing.email || '',
      type: existing.type,
      status: existing.status,
      notes: existing.notes || '',
      tags: (existing.tags || []).join(', '),
      companyName: existing.companyName || '',
      taxNumber: existing.taxNumber || '',
      nationalId: existing.nationalId || '',
      alternatePhone: existing.alternatePhone || '',
      address: existing.address || '',
      city: existing.city || '',
      creditLimit: existing.creditLimit,
      preferredLanguage: existing.preferredLanguage || 'en',
      preferredContact: existing.preferredContact || 'mobile',
      source: existing.source || 'walk-in',
    })
  }, [existing, reset])

  const same = watch('whatsappSameAsMobile')
  const mobile = watch('mobile')
  const customerType = watch('type')
  const showCompany = customerType === 'corporate' || customerType === 'fleet'

  const mutation = useMutation({
    mutationFn: (values: FormValues) => {
      const payload = {
        firstName: values.firstName,
        secondName: values.secondName,
        mobile: values.mobile,
        whatsappSameAsMobile: values.whatsappSameAsMobile,
        whatsapp: values.whatsappSameAsMobile ? values.mobile : values.whatsapp,
        email: values.email,
        type: values.type,
        status: values.status,
        notes: values.notes,
        tags: values.tags
          .split(',')
          .map((t: string) => t.trim())
          .filter(Boolean),
        companyName: values.companyName || undefined,
        taxNumber: values.taxNumber || undefined,
        nationalId: values.nationalId || undefined,
        alternatePhone: values.alternatePhone || undefined,
        address: values.address || undefined,
        city: values.city || undefined,
        creditLimit: values.creditLimit,
        preferredLanguage: values.preferredLanguage || undefined,
        preferredContact: values.preferredContact || undefined,
        source: values.source || undefined,
      }
      return isEdit ? updateCustomer(id!, payload) : createCustomer(payload)
    },
    onSuccess: (customer) => {
      void qc.invalidateQueries({ queryKey: ['customers'] })
      void qc.invalidateQueries({ queryKey: ['customer', customer.id] })
      navigate(`/customers/${customer.id}`)
    },
    onError: (e) => setApiError(getApiErrorMessage(e)),
  })

  if (isEdit && isLoading) {
    return <p className="text-sm text-steel-500">Loading customer…</p>
  }

  return (
    <div>
      <PageHeader
        title={
          isEdit
            ? `Edit ${existing ? `${existing.firstName} ${existing.secondName}` : 'customer'}`
            : 'New customer'
        }
        subtitle={
          isEdit
            ? `${existing?.customerNumber || ''} · Update profile details`
            : 'Customer Number is auto-generated. Duplicate mobile numbers are blocked.'
        }
        actions={
          <Link to={isEdit ? `/customers/${id}` : '/customers'}>
            <Button variant="secondary">Cancel</Button>
          </Link>
        }
      />

      <form
        className="space-y-4"
        onSubmit={handleSubmit((values) => {
          setApiError('')
          mutation.mutate(values)
        })}
      >
        <Card title="Identity">
          <div className="grid gap-4 md:grid-cols-2">
            <Input
              label="First name"
              error={errors.firstName?.message}
              {...register('firstName')}
            />
            <Input
              label="Second name"
              error={errors.secondName?.message}
              {...register('secondName')}
            />
            <Input label="National ID" {...register('nationalId')} />
            <Select
              label="Type"
              options={[
                { value: 'individual', label: 'Individual' },
                { value: 'corporate', label: 'Corporate' },
                { value: 'fleet', label: 'Fleet' },
              ]}
              {...register('type')}
            />
            <Select
              label="Status"
              options={[
                { value: 'active', label: 'Active' },
                { value: 'inactive', label: 'Inactive' },
                { value: 'blacklisted', label: 'Blacklisted' },
              ]}
              {...register('status')}
            />
            <Input label="Tags (comma separated)" {...register('tags')} />
          </div>
        </Card>

        <Card title="Contact">
          <div className="grid gap-4 md:grid-cols-2">
            <Input
              label="Mobile"
              error={errors.mobile?.message}
              {...register('mobile')}
            />
            <Input label="Alternate phone" {...register('alternatePhone')} />
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm text-steel-700">
                <input
                  type="checkbox"
                  checked={same}
                  onChange={(e) => {
                    setValue('whatsappSameAsMobile', e.target.checked)
                    if (e.target.checked) setValue('whatsapp', mobile)
                  }}
                />
                WhatsApp same as mobile
              </label>
              <Input
                label="WhatsApp"
                disabled={same}
                value={same ? mobile : watch('whatsapp')}
                onChange={(e) => setValue('whatsapp', e.target.value)}
              />
            </div>
            <Input
              label="Email"
              error={errors.email?.message}
              {...register('email')}
            />
            <Textarea
              label="Address"
              className="md:col-span-2 min-h-[72px]"
              {...register('address')}
            />
            <Input label="City" {...register('city')} />
            <Select
              label="Preferred contact"
              options={CONTACT_CHANNEL_OPTIONS}
              {...register('preferredContact')}
            />
            <Select
              label="Preferred language"
              options={LANGUAGE_OPTIONS}
              {...register('preferredLanguage')}
            />
          </div>
        </Card>

        <Card title="Commercial">
          <div className="grid gap-4 md:grid-cols-2">
            {showCompany && (
              <>
                <Input label="Company name" {...register('companyName')} />
                <Input label="Tax number" {...register('taxNumber')} />
              </>
            )}
            <Input
              label="Credit limit"
              type="number"
              step="0.01"
              {...register('creditLimit')}
            />
            <Select
              label="Source"
              options={CUSTOMER_SOURCE_OPTIONS}
              {...register('source')}
            />
          </div>
        </Card>

        <Card title="Preferences">
          <Textarea label="Notes" {...register('notes')} />
        </Card>

        {apiError && <p className="text-sm text-danger-500">{apiError}</p>}
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending
            ? 'Saving…'
            : isEdit
              ? 'Save changes'
              : 'Create customer'}
        </Button>
      </form>
    </div>
  )
}
