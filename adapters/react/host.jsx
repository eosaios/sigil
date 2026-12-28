// Copyright (c) 2026 DreamSailing
// SPDX-License-Identifier: MIT
import {createElement, cloneElement, useState} from 'react'
import './ui.css'

// Translate Sigil's generated inline declarations at the renderer boundary.
function h(tag, attrs, ...children) {
  const {class: name, style, ...props} = attrs || {}
  // React also invokes refs with null when detaching a host node.
  if (props.ref && tag === 'dialog') {
    const attach=props.ref
    props.ref=node=>{ if (node) attach(node) }
  }
  if (name) props.className = name
  if (style) props.style = Object.fromEntries(style.split(';').filter(x=>x.includes(':')).map(x=>{
    const at=x.indexOf(':')
    return [x.slice(0,at).trim().replace(/-([a-z])/g,(_,c)=>c.toUpperCase()),x.slice(at+1).trim()]
  }))
  return createElement(tag, props, ...children)
}
export function Panel({as='section', children, className='', ...props}) {
  const card = Card({border:true,shadow:false,padding:'var(--sigil-padding, 24px)'},children)
  return createElement(as,{...card.props,...props,className:'sg-panel '+className})
}
export function Action({children, className='', type, variant, ...props}) {
  // Preserve native submit behavior for host forms without an explicit type.
  const kind = variant || (className.split(' ').some(x=>['ghost','link'].includes(x))?'ghost':'primary')
  return Button({...props,type,className:'sg-action '+className,variant:kind,size:'sm'},children)
}
export const Field = props => Input(props)
export const Multiline = props => Textarea(props)
export const Choice = props => <select {...props} data-sigil="choice"/>
export const Status = ({children}) => Badge({style:{textTransform:'none',letterSpacing:'normal'}},children)
export const Blank = ({children,...attrs}) => cloneElement(EmptyState({},children),attrs)
export const Sheet = ({children,...attrs}) => Drawer(attrs,children)
export const Metric = ({label,children}) => <div className="sg-metric"><small>{label}</small><strong>{children}</strong></div>
export const ItemCard = ({icon,title,children}) => <Panel><div className="sg-item">{icon}<strong>{title}</strong></div>{children}</Panel>
export const PriceCard = props => <Panel as="div" {...props}/>
export const Setting = props => <div data-sigil="setting" {...props}/>
export const Disclosure = ({label,children,...attrs}) => <details {...attrs}><summary>{label}</summary>{children}</details>
export function Filters({fields,values,onChange,resetLabel}) {
  return <div className="sg-filters">{fields.map(({id,label,options})=>
    <Choice key={id} aria-label={label} value={values[id]||''} onChange={e=>onChange({...values,[id]:e.target.value})}>
      <option value="">{label}</option>
      {options.map(([value,name])=><option key={value} value={value}>{name}</option>)}
    </Choice>)}<Action type="button" variant="secondary" onClick={()=>onChange({})}>{resetLabel}</Action></div>
}
export function Workspace({brand,groups,footer,Link,active,title,menuLabel,tools,children,className='',...props}) {
  const [open,setOpen]=useState(false)
  const sidebar=<div className="sg-rail">{brand}<nav aria-label={menuLabel}>
    {groups.map(group=><div key={group.label}><small>{group.label}</small>
      {group.items.map(item=><Link key={item.id} href={item.href} aria-current={item.id===active?'page':undefined} onClick={()=>setOpen(false)}>
        {item.icon}{item.label}</Link>)}</div>)}</nav>{footer}</div>
  const body=<div className="sg-content">
    <header className="sg-heading"><Action type="button" className="sg-menu ghost" aria-label={menuLabel} aria-expanded={open} onClick={()=>setOpen(!open)}>☰</Action>
      <h1>{title}</h1>{tools}</header>{children}</div>
  return cloneElement(AppShell({sidebar},body),{...props,className:'sigil-shell '+className,'data-expanded':open,
    onKeyDown:e=>{if(!e.defaultPrevented && e.key==='Escape')setOpen(false)}})
}
