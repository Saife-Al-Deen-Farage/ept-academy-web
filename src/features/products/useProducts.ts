import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { uploadReceipt } from '@/lib/storage'
import type { PaymentMethod, PaymentStatus, Product, ProductOrder, TableInsert } from '@/types/db'

export type ProductOrderWithProduct = ProductOrder & {
  products: Pick<Product, 'id' | 'title_ar' | 'price_egp'> | null
}

export function discountPercent(price: number, compareAt: number | null | undefined): number | null {
  if (!compareAt || compareAt <= price || compareAt <= 0) return null
  return Math.round(((compareAt - price) / compareAt) * 100)
}

export function useProducts(includeUnpublished = false) {
  return useQuery({
    queryKey: ['products', { includeUnpublished }],
    queryFn: async (): Promise<Product[]> => {
      let query = supabase
        .from('products')
        .select('*')
        .order('is_featured', { ascending: false })
        .order('sort_order', { ascending: true })
      if (!includeUnpublished) query = query.eq('is_published', true)
      const { data, error } = await query
      if (error) throw error
      return data
    },
  })
}

export function useProduct(id: string | undefined) {
  return useQuery({
    queryKey: ['product', id],
    enabled: Boolean(id),
    queryFn: async (): Promise<Product | null> => {
      if (!id) return null
      const { data, error } = await supabase.from('products').select('*').eq('id', id).maybeSingle()
      if (error) throw error
      return data
    },
  })
}

export interface PlaceOrderParams {
  productId: string
  studentId: string | null
  buyerName: string
  buyerEmail: string
  buyerPhone: string
  amountEgp: number
  method: PaymentMethod
  senderNumber: string
  transferredAt: string | null
  receiptFile: File
  note?: string
  promoCodeId?: string | null
  discountEgp?: number
}

/** Works for both guests (no account) and signed-in students. */
export function usePlaceProductOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: PlaceOrderParams) => {
      const receiptPath = await uploadReceipt(params.receiptFile, params.studentId)
      // No .select() after insert: guests are not allowed to read orders back.
      const { error } = await supabase.from('product_orders').insert({
        product_id: params.productId,
        student_id: params.studentId,
        buyer_name: params.buyerName.trim(),
        buyer_email: params.buyerEmail.trim().toLowerCase(),
        buyer_phone: params.buyerPhone.trim(),
        amount_egp: params.amountEgp,
        method: params.method,
        sender_number: params.senderNumber.trim(),
        transferred_at: params.transferredAt,
        receipt_path: receiptPath,
        note: params.note?.trim() || null,
        promo_code_id: params.promoCodeId ?? null,
        discount_egp: params.discountEgp ?? 0,
      })
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['product-orders'] }),
  })
}

export function useMyProductOrders(studentId: string | undefined) {
  return useQuery({
    queryKey: ['product-orders', 'mine', studentId],
    enabled: Boolean(studentId),
    queryFn: async (): Promise<ProductOrderWithProduct[]> => {
      if (!studentId) return []
      const { data, error } = await supabase
        .from('product_orders')
        .select('*, products(id, title_ar, price_egp)')
        .eq('student_id', studentId)
        .order('submitted_at', { ascending: false })
      if (error) throw error
      return data as ProductOrderWithProduct[]
    },
  })
}

// ---------- Admin ----------

export function useSaveProduct() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: TableInsert<'products'> & { id?: string }) => {
      const { id, ...values } = payload
      if (id) {
        const { error } = await supabase.from('products').update(values).eq('id', id)
        if (error) throw error
        return
      }
      const { error } = await supabase.from('products').insert(values)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] })
      queryClient.invalidateQueries({ queryKey: ['product'] })
    },
  })
}

export function useProductOrdersAdmin(status: PaymentStatus | 'all', enabled = true) {
  return useQuery({
    queryKey: ['product-orders', 'admin', status],
    enabled,
    queryFn: async (): Promise<ProductOrderWithProduct[]> => {
      let query = supabase
        .from('product_orders')
        .select('*, products(id, title_ar, price_egp)')
        .order('submitted_at', { ascending: false })
      if (status !== 'all') query = query.eq('status', status)
      const { data, error } = await query
      if (error) throw error
      return data as ProductOrderWithProduct[]
    },
  })
}

export function useDecideProductOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      id: string
      status: 'approved' | 'rejected'
      decidedBy: string
      reason?: string
    }) => {
      const { error } = await supabase
        .from('product_orders')
        .update({
          status: params.status,
          decided_by: params.decidedBy,
          decided_at: new Date().toISOString(),
          decision_reason: params.reason?.trim() || null,
        })
        .eq('id', params.id)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['product-orders'] })
      queryClient.invalidateQueries({ queryKey: ['revenue'] })
      queryClient.invalidateQueries({ queryKey: ['admin-counts'] })
    },
  })
}

export function useMarkOrderFulfilled() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: { id: string; fulfilled: boolean }) => {
      const { error } = await supabase
        .from('product_orders')
        .update({ fulfilled_at: params.fulfilled ? new Date().toISOString() : null })
        .eq('id', params.id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['product-orders'] }),
  })
}
