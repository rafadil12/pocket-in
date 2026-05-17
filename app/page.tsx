"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase"
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/app-sidebar"
import { ArrowUpRight, ArrowDownRight, Wallet, Loader2 } from "lucide-react"

interface Transaksi {
  id: string
  judul: string
  nominal: number
  kategori: string
  tipe: "pemasukan" | "pengeluaran"
  tanggal: string
}

export default function DashboardPage() {
  const router = useRouter()
  const supabase = createClient()
  
  const [loading, setLoading] = useState(true)
  const [transaksi, setTransaksi] = useState<Transaksi[]>([])
  const [summary, setSummary] = useState({ totalPemasukan: 0, totalPengeluaran: 0, sisaSaldo: 0 })

  useEffect(() => {
    const fetchData = async () => {
      // 1. Cek User Auth
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push("/login")
        return
      }

      // 2. Ambil Data Transaksi Milik User Ini
      const { data, error } = await supabase
        .from("transaksi")
        .select("*")
        .order("tanggal", { ascending: false }) // Urutkan dari yang terbaru
        .order("created_at", { ascending: false })

      if (error) {
        console.error("Gagal mengambil data:", error.message)
      } else if (data) {
        setTransaksi(data)
        
        // 3. Hitung Ringkasan Keuangan
        let pem = 0
        let peng = 0
        
        data.forEach((item: Transaksi) => {
          if (item.tipe === "pemasukan") {
            pem += item.nominal
          } else {
            peng += item.nominal
          }
        })

        setSummary({
          totalPemasukan: pem,
          totalPengeluaran: peng,
          sisaSaldo: pem - peng
        })
      }
      setLoading(false)
    }

    fetchData()
  }, [router, supabase])

  // Fungsi Helper Format Rupiah
  const formatRupiah = (angka: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0
    }).format(angka)
  }

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-50 font-mono">
        <Loader2 className="w-8 h-8 animate-spin text-slate-600" />
        <span className="ml-2 text-slate-600">Memuat Dashboard...</span>
      </div>
    )
  }

  return (
    <SidebarProvider>
      <AppSidebar />
      <main className="p-6 w-full bg-slate-50 min-h-screen font-mono">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <SidebarTrigger />
          <h1 className="text-3xl font-bold tracking-tight">Dashboard Overview</h1>
        </div>
        
        {/* 3 Kartu Ringkasan (Stats Cards) */}
        <div className="grid gap-4 md:grid-cols-3 mb-8">
          {/* Sisa Saldo */}
          <div className="p-6 bg-white rounded-xl border shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground uppercase font-semibold tracking-wider">Sisa Saldo</p>
              <p className="text-2xl font-bold mt-1">{formatRupiah(summary.sisaSaldo)}</p>
            </div>
            <div className="p-3 bg-blue-50 rounded-lg text-blue-600">
              <Wallet className="w-6 h-6" />
            </div>
          </div>

          {/* Total Pemasukan */}
          <div className="p-6 bg-white rounded-xl border shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground uppercase font-semibold tracking-wider">Total Pemasukan</p>
              <p className="text-2xl font-bold text-green-600 mt-1">{formatRupiah(summary.totalPemasukan)}</p>
            </div>
            <div className="p-3 bg-green-50 rounded-lg text-green-600">
              <ArrowUpRight className="w-6 h-6" />
            </div>
          </div>

          {/* Total Pengeluaran */}
          <div className="p-6 bg-white rounded-xl border shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground uppercase font-semibold tracking-wider">Total Pengeluaran</p>
              <p className="text-2xl font-bold text-red-600 mt-1">{formatRupiah(summary.totalPengeluaran)}</p>
            </div>
            <div className="p-3 bg-red-50 rounded-lg text-red-600">
              <ArrowDownRight className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Tabel Transaksi Terakhir */}
        <div className="bg-white rounded-xl border shadow-sm p-6">
          <h2 className="text-xl font-bold mb-4">Transaksi Terakhir</h2>
          {transaksi.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">Belum ada transaksi dicatat. Silakan ke menu Catat Transaksi.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b text-muted-foreground uppercase text-xs font-semibold tracking-wider">
                    <th className="pb-3">Tanggal</th>
                    <th className="pb-3">Keterangan</th>
                    <th className="pb-3">Kategori</th>
                    <th className="pb-3 text-right">Nominal</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {transaksi.slice(0, 5).map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 py-3-set text-slate-600">{item.tanggal}</td>
                      <td className="py-3 font-medium text-slate-900">{item.judul}</td>
                      <td className="py-3">
                        <span className="px-2 py-1 text-xs font-semibold rounded-full bg-slate-100 text-slate-700">
                          {item.kategori}
                        </span>
                      </td>
                      <td className={`py-3 text-right font-bold ${item.tipe === 'pemasukan' ? 'text-green-600' : 'text-red-600'}`}>
                        {item.tipe === 'pemasukan' ? '+' : '-'} {formatRupiah(item.nominal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </SidebarProvider>
  )
}