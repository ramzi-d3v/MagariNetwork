"use client"
import React, { createContext, useReducer, useState } from 'react'
import CartReducer from '@/components/CartReducer'
import { AuthProvider } from '@/firebase/AuthContext'
import { Toaster } from "@/components/ui/sonner"

export const CartContext = createContext()

const ContextProvider = ({ children }) => {
  const [cart, dispatch] = useReducer(CartReducer, [])
  const [isCartOpen, setIsCartOpen] = useState(false)

  return (
    <AuthProvider>
      <CartContext.Provider value={{ cart, dispatch, isCartOpen, setIsCartOpen }}>
        {children}
        <Toaster position="bottom-left" />
      </CartContext.Provider>
    </AuthProvider>
  )
}

export default ContextProvider
