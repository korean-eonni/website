'use client'

import { createContext, useContext } from 'react'

/**
 * Товар, уже прочитаний сервером у layout (10.12.2026): сторінка одразу
 * показує його в HTML — пошуковики бачать назву, ціну й опис, а покупець не
 * чекає на спінер. Свіжі дані (залишок) сторінка все одно довантажує сама.
 */
const InitialProductContext = createContext<Record<string, unknown> | null>(null)

export function InitialProductProvider({
  product,
  children,
}: {
  product: Record<string, unknown> | null
  children: React.ReactNode
}) {
  return <InitialProductContext.Provider value={product}>{children}</InitialProductContext.Provider>
}

export function useInitialProduct<T>(): T | null {
  return useContext(InitialProductContext) as T | null
}
