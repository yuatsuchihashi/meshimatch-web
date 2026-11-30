'use client';
import { useState } from 'react';
import s from '../meetup.module.css';

export function CopyAnswerLink({path,index}:{path:string;index:number}){
  const [status,setStatus]=useState('');
  async function copy(){
    try {
      await navigator.clipboard.writeText(new URL(path,window.location.origin).href);
      setStatus('コピーしました');
    }catch{
      setStatus('コピーできませんでした。リンクを開いてアドレスをコピーしてください。');
    }
  }
  return <span className={s.buttons}>
    <a className={s.secondaryLink} href={path} target="_blank" rel="noreferrer">{index}人目の回答リンク</a>
    <button type="button" aria-label={index+'人目の回答リンクをコピー'} onClick={copy}>コピー</button>
    {status&&<span className={s.small} role="status">{status}</span>}
  </span>;
}
