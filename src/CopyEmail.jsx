import React, { useState } from 'react'

export const CONTACT_EMAIL = 'designbyraido@gmail.com'
export const LINKEDIN_URL = 'https://www.linkedin.com/in/renzigiancarlo'
export const RESUME_PATH = '/Resume - Giancarlo Renzi.pdf'

const CELL = 'flex items-center min-h-[44px] md:min-h-[38px] px-3 bg-[#090A0C] font-mono font-bold text-[12px] leading-none tracking-widest uppercase transition-colors duration-100 hud-btn'

// A two-column block of buttons that share their borders. The 1px gaps show the accent background.
export function LinkBlock({ className = '', children }) {
  return <div className={`grid grid-cols-2 gap-px bg-infil border border-infil ${className}`}>{children}</div>
}

export function LinkCell({ href, className = 'justify-center', children }) {
  const external = !href.startsWith('mailto:')
  return (
    <a href={href} {...(external && { target: '_blank', rel: 'noreferrer' })} className={`${CELL} ${className}`}>{children}</a>
  )
}

// mailto: does nothing on machines without a mail app, so the address is also shown and copyable.
export function CopyEmail({ className = 'justify-center' }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="col-span-2 flex gap-px">
      <LinkCell href={`mailto:${CONTACT_EMAIL}`} className={`flex-1 min-w-0 !normal-case !tracking-normal ${className}`}><span className="truncate leading-normal text-[clamp(11px,3.4vw,13px)]">{CONTACT_EMAIL}</span></LinkCell>
      <button type="button" onClick={copy} className={`${CELL} justify-center w-[84px] shrink-0 !px-0`}>
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  )
}
