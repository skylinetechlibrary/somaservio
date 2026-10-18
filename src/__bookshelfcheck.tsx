import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import BookshelfSelector from './components/library/BookshelfSelector';
import ProfileSortToggle from './components/profile/ProfileSortToggle';
import type { ProfileContentSort } from './lib/profile-content-sort';
import './index.css';
function Check(){const [sort,setSort]=useState<ProfileContentSort>('latest'); return <><ProfileSortToggle value={sort} onChange={setSort} label="resources"/><output>{sort}</output><BookshelfSelector educationLevel="secondary" classes={Array.from({length:15},(_,i)=>({id:String(i),name:`Class ${i+1}`}))} onBack={()=>{}} onSelectClass={()=>{}}/></>}
const root=document.getElementById('root');if(root)createRoot(root).render(<Check/>);
