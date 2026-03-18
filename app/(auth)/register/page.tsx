'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabase'

export default function RegisterPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault()
    setMessage('注册中...')

    const { error } = await supabase.auth.signUp({
      email,
      password,
    })

    if (error) {
      setMessage('注册失败：' + error.message)
      return
    }

    setMessage('注册成功，请返回登录页登录')
  }

  return (
    <main style={{ padding: '40px', maxWidth: '420px' }}>
      <h1>用户注册</h1>

      <form
        onSubmit={handleRegister}
        style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '20px' }}
      >
        <input
          type="email"
          placeholder="请输入邮箱"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          style={{ padding: '10px', fontSize: '16px' }}
        />

        <input
          type="password"
          placeholder="请输入密码"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          style={{ padding: '10px', fontSize: '16px' }}
        />

        <button type="submit" style={{ padding: '10px', fontSize: '16px', cursor: 'pointer' }}>
          注册
        </button>
      </form>

      <p style={{ marginTop: '16px' }}>{message}</p>
    </main>
  )
}