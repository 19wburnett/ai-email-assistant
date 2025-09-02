'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { toast } from 'react-hot-toast'
import { supabase } from '@/lib/supabase'

interface BusinessProfile {
  businessName: string
  industry: string
  businessType: string
  services: string[]
  description: string
  tone: string
  contactInfo: {
    phone?: string
    website?: string
    address?: string
  }
  responsePreferences: {
    includeSignature: boolean
    includeContactInfo: boolean
    followUpTimeline: string
  }
}

interface BusinessOnboardingProps {
  onComplete: (profile: BusinessProfile) => void
  onSkip: () => void
}

const INDUSTRIES = [
  'Technology', 'Healthcare', 'Finance', 'Real Estate', 'Legal', 'Consulting',
  'Marketing', 'E-commerce', 'Manufacturing', 'Construction', 'Education',
  'Hospitality', 'Food & Beverage', 'Retail', 'Transportation', 'Other'
]

const BUSINESS_TYPES = [
  'Sole Proprietorship', 'LLC', 'Corporation', 'Partnership', 'Freelancer', 'Startup', 'Agency'
]

const TONES = [
  { value: 'professional', label: 'Professional & Formal' },
  { value: 'friendly', label: 'Friendly & Approachable' },
  { value: 'casual', label: 'Casual & Conversational' },
  { value: 'authoritative', label: 'Authoritative & Expert' }
]

export default function BusinessOnboarding({ onComplete, onSkip }: BusinessOnboardingProps) {
  const [step, setStep] = useState(1)
  const [profile, setProfile] = useState<BusinessProfile>({
    businessName: '',
    industry: '',
    businessType: '',
    services: [],
    description: '',
    tone: 'professional',
    contactInfo: {},
    responsePreferences: {
      includeSignature: true,
      includeContactInfo: true,
      followUpTimeline: '24-48 hours'
    }
  })
  const [newService, setNewService] = useState('')

  const addService = () => {
    if (newService.trim() && !profile.services.includes(newService.trim())) {
      setProfile(prev => ({
        ...prev,
        services: [...prev.services, newService.trim()]
      }))
      setNewService('')
    }
  }

  const removeService = (service: string) => {
    setProfile(prev => ({
      ...prev,
      services: prev.services.filter(s => s !== service)
    }))
  }

  const handleSubmit = async () => {
    if (!profile.businessName || !profile.industry || !profile.description) {
      toast.error('Please fill in all required fields')
      return
    }

    try {
      console.log('Submitting business profile:', profile)
      
      const response = await fetch('/api/business-profile', {
        method: 'POST',
        credentials: 'include', // Include cookies for authentication
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(profile)
      })

      if (response.ok) {
        toast.success('Business profile saved!')
        onComplete(profile)
      } else {
        const errorData = await response.text()
        console.error('API Error:', response.status, errorData)
        throw new Error(`Failed to save profile: ${response.status} - ${errorData}`)
      }
    } catch (error) {
      console.error('Error saving profile:', error)
      toast.error(`Failed to save business profile: ${error.message}`)
    }
  }

  const renderStep1 = () => (
    <div className="space-y-6">
      <div>
        <Label htmlFor="businessName">Business Name *</Label>
        <Input
          id="businessName"
          value={profile.businessName}
          onChange={(e) => setProfile(prev => ({ ...prev, businessName: e.target.value }))}
          placeholder="Enter your business name"
          className="mt-1"
        />
      </div>

      <div>
        <Label htmlFor="industry">Industry *</Label>
        <Select value={profile.industry} onValueChange={(value) => setProfile(prev => ({ ...prev, industry: value }))}>
          <SelectTrigger className="mt-1">
            <SelectValue placeholder="Select your industry" />
          </SelectTrigger>
          <SelectContent>
            {INDUSTRIES.map(industry => (
              <SelectItem key={industry} value={industry}>{industry}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <Label htmlFor="businessType">Business Type</Label>
        <Select value={profile.businessType} onValueChange={(value) => setProfile(prev => ({ ...prev, businessType: value }))}>
          <SelectTrigger className="mt-1">
            <SelectValue placeholder="Select business type" />
          </SelectTrigger>
          <SelectContent>
            {BUSINESS_TYPES.map(type => (
              <SelectItem key={type} value={type}>{type}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )

  const renderStep2 = () => (
    <div className="space-y-6">
      <div>
        <Label htmlFor="description">Business Description *</Label>
        <Textarea
          id="description"
          value={profile.description}
          onChange={(e) => setProfile(prev => ({ ...prev, description: e.target.value }))}
          placeholder="Describe what your business does, your target customers, and your unique value proposition..."
          className="mt-1 min-h-[120px]"
        />
        <p className="text-sm text-muted-foreground mt-1">
          This helps the AI understand your business and write more relevant responses.
        </p>
      </div>

      <div>
        <Label>Services/Products</Label>
        <div className="flex gap-2 mt-1">
          <Input
            value={newService}
            onChange={(e) => setNewService(e.target.value)}
            placeholder="Add a service or product"
            onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addService())}
          />
          <Button onClick={addService} variant="outline" size="sm">
            Add
          </Button>
        </div>
        {profile.services.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-3">
            {profile.services.map(service => (
              <Badge key={service} variant="secondary" className="cursor-pointer" onClick={() => removeService(service)}>
                {service} ×
              </Badge>
            ))}
          </div>
        )}
      </div>
    </div>
  )

  const renderStep3 = () => (
    <div className="space-y-6">
      <div>
        <Label>Communication Tone</Label>
        <div className="grid grid-cols-1 gap-3 mt-2">
          {TONES.map(tone => (
            <label key={tone.value} className="flex items-center space-x-3 cursor-pointer">
              <input
                type="radio"
                name="tone"
                value={tone.value}
                checked={profile.tone === tone.value}
                onChange={(e) => setProfile(prev => ({ ...prev, tone: e.target.value }))}
                className="text-blue-600"
              />
              <div>
                <span className="font-medium">{tone.label}</span>
              </div>
            </label>
          ))}
        </div>
      </div>

      <div>
        <Label htmlFor="phone">Phone (Optional)</Label>
        <Input
          id="phone"
          value={profile.contactInfo.phone || ''}
          onChange={(e) => setProfile(prev => ({ 
            ...prev, 
            contactInfo: { ...prev.contactInfo, phone: e.target.value }
          }))}
          placeholder="(555) 123-4567"
          className="mt-1"
        />
      </div>

      <div>
        <Label htmlFor="website">Website (Optional)</Label>
        <Input
          id="website"
          value={profile.contactInfo.website || ''}
          onChange={(e) => setProfile(prev => ({ 
            ...prev, 
            contactInfo: { ...prev.contactInfo, website: e.target.value }
          }))}
          placeholder="https://yourwebsite.com"
          className="mt-1"
        />
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Welcome to AI Email Assistant!</CardTitle>
          <CardDescription>
            Let's set up your business profile to create personalized, professional email responses.
          </CardDescription>
          <div className="flex justify-center mt-4">
            <div className="flex space-x-2">
              {[1, 2, 3].map(i => (
                <div
                  key={i}
                  className={`w-3 h-3 rounded-full ${
                    i === step ? 'bg-blue-600' : i < step ? 'bg-green-600' : 'bg-gray-300'
                  }`}
                />
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {step === 1 && (
            <>
              <div className="text-center mb-6">
                <h3 className="text-lg font-semibold">Step 1: Basic Information</h3>
                <p className="text-sm text-muted-foreground">Tell us about your business</p>
              </div>
              {renderStep1()}
            </>
          )}

          {step === 2 && (
            <>
              <div className="text-center mb-6">
                <h3 className="text-lg font-semibold">Step 2: Business Details</h3>
                <p className="text-sm text-muted-foreground">Help the AI understand what you do</p>
              </div>
              {renderStep2()}
            </>
          )}

          {step === 3 && (
            <>
              <div className="text-center mb-6">
                <h3 className="text-lg font-semibold">Step 3: Communication Style</h3>
                <p className="text-sm text-muted-foreground">Customize how the AI responds</p>
              </div>
              {renderStep3()}
            </>
          )}

          <div className="flex justify-between pt-6">
            <div className="flex gap-2">
              {step > 1 && (
                <Button variant="outline" onClick={() => setStep(step - 1)}>
                  Previous
                </Button>
              )}
              <Button variant="ghost" onClick={onSkip}>
                Skip Setup
              </Button>
            </div>

            <div>
              {step < 3 ? (
                <Button onClick={() => setStep(step + 1)}>
                  Next
                </Button>
              ) : (
                <Button onClick={handleSubmit}>
                  Complete Setup
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
