"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase"
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/app-sidebar"
import { Calendar, ArrowUpRight, ArrowDownRight, Loader2, Filter, PieChart as PieIcon, BarChart3 } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"

import { 
  ResponsiveContainer, 
  ComposedChart, 
  Bar, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as ChartTooltip, 
  Legend,
  PieChart,
  Pie,
  Cell
} from "recharts"

interface Transaksi {
  id: string
  judul: string
  nominal: number
  kategori: string
  tipe: "pemasukan" | "pengeluaran"
  tanggal: string
}

type FilterType = "harian" | "mingguan" | "bulanan" | "custom"

const WARNA_KATEGORI = ["#f59e0b", "#a855f7", "#3b82f6", "#10b981", "#ef4444", "#64748b"]

const formatRupiah = (angka: number) => {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0
  }).format(angka)
}

export default function RiwayatPage() {
  const router = useRouter()
  const supabase = createClient()

  const [loading, setLoading] = useState(true)
  const [semuaTransaksi, setSemuaTransaksi] = useState<Transaksi[]>([])
  const [filter, setFilter] = useState<FilterType>("bulanan")

  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const hariIni = new Date().toISOString().split("T")[0]
  
  const [startDate, setStartDate] = useState(hariIni)
  const [endDate, setEndDate] = useState(hariIni)
  const [appliedStartDate, setAppliedStartDate] = useState(hariIni)
  const [appliedEndDate, setAppliedEndDate] = useState(hariIni)

  // 1. SATU-SATUNYA EFFECT: Hanya untuk fetch data eksternal dari Supabase
  useEffect(() => {
    const fetchRiwayat = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push("/login")
        return
      }

      const { data, error } = await supabase
        .from("transaksi")
        .select("*")
        .order("tanggal", { ascending: true })

      if (error) {
        console.error(error.message)
      } else if (data) {
        setSemuaTransaksi(data as Transaksi[])
      }
      setLoading(false)
    }

    fetchRiwayat()
  }, [router, supabase])

  // ========================================================================
  // LOGIKA KOMPUTASI INSTAN (Murni Perhitungan, Bebas Side-Effect & Bebas Error)
  // ========================================================================
  const kini = new Date()
  
  // Saring data berdasarkan filter aktif secara langsung saat render
  const hasilFilter = semuaTransaksi.filter((item) => {
    const tglTransaksi = new Date(item.tanggal)
    
    if (filter === "harian") {
      return tglTransaksi.toDateString() === kini.toDateString()
    }
    if (filter === "mingguan") {
      const selisihWaktu = kini.getTime() - tglTransaksi.getTime()
      const selisihHari = selisihWaktu / (1000 * 3600 * 24)
      return selisihHari >= 0 && selisihHari <= 7
    }
    if (filter === "bulanan") {
      return (
        tglTransaksi.getMonth() === kini.getMonth() &&
        tglTransaksi.getFullYear() === kini.getFullYear()
      )
    }
    if (filter === "custom") {
      return item.tanggal >= appliedStartDate && item.tanggal <= appliedEndDate
    }
    return true
  })

  // Sediakan data untuk tabel (terbaru di atas)
  const filteredTransaksi = [...hasilFilter].sort((a, b) => new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime())

  // Hitung akumulasi statistik finansial harian dan kategori secara paralel
  let totalPemasukan = 0
  let totalPengeluaran = 0
  const petaKategori: { [key: string]: number } = {}
  const petaTren: { [key: string]: { pem: number; peng: number } } = {}

  hasilFilter.forEach((item) => {
    if (!petaTren[item.tanggal]) {
      petaTren[item.tanggal] = { pem: 0, peng: 0 }
    }

    if (item.tipe === "pemasukan") {
      totalPemasukan += item.nominal
      petaTren[item.tanggal].pem += item.nominal
    } else {
      totalPengeluaran += item.nominal
      petaTren[item.tanggal].peng += item.nominal
      petaKategori[item.kategori] = (petaKategori[item.kategori] || 0) + item.nominal
    }
  })

  // Format ke Array untuk Donut Chart
  const kategoriStats = Object.keys(petaKategori).map((namaKey) => {
    const totalKategori = petaKategori[namaKey]
    return {
      name: namaKey,
      value: totalKategori,
      persentase: totalPengeluaran > 0 ? Math.round((totalKategori / totalPengeluaran) * 100) : 0
    }
  }).sort((a, b) => b.value - a.value)

  // Format ke Array untuk Grafik Tren Aliran Kas
  const trenStats = Object.keys(petaTren).map((tglKey) => ({
    tanggalLabel: tglKey.split("-").slice(1).join("/"),
    Pemasukan: petaTren[tglKey].pem,
    Pengeluaran: petaTren[tglKey].peng
  }))

  const handleApplyCustomFilter = () => {
    setAppliedStartDate(startDate)
    setAppliedEndDate(endDate)
    setFilter("custom")
    setIsFilterOpen(false)
  }

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-50 font-mono">
        <Loader2 className="w-8 h-8 animate-spin text-slate-600" />
        <span className="ml-2 text-slate-600">Sinkronisasi Struktur Grafik...</span>
      </div>
    )
  }

  return (
    <SidebarProvider>
      <AppSidebar />
      <main className="p-6 w-full bg-slate-50 min-h-screen font-mono">
        <div className="flex items-center gap-4 mb-8">
          <SidebarTrigger />
          <h1 className="text-3xl font-bold tracking-tight">Review Catatan</h1>
        </div>

        {/* CONTROL BAR PANEL */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 relative">
          <div className="flex gap-1 bg-slate-200 p-1 rounded-lg w-full sm:w-auto max-w-xs">
            {(["harian", "mingguan", "bulanan"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`flex-1 px-4 py-1.5 text-xs font-bold rounded-md capitalize transition-all ${
                  filter === tab ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="relative self-end sm:self-auto">
            <Button
              onClick={() => setIsFilterOpen(!isFilterOpen)}
              variant="outline"
              className={`flex items-center gap-2 font-bold text-xs h-9 bg-white shadow-sm border ${
                filter === "custom" ? "border-slate-900 text-slate-900 font-extrabold bg-slate-50" : "text-slate-600"
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              {filter === "custom" ? "Range Aktif" : "Pilih Rentang"}
            </Button>

            {isFilterOpen && (
              <div className="absolute right-0 top-11 z-50 p-4 bg-white rounded-xl border shadow-xl w-72 space-y-4 animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Dari Tanggal</label>
                  <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-8 text-xs" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Sampai Tanggal</label>
                  <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="h-8 text-xs" />
                </div>
                <Button onClick={handleApplyCustomFilter} className="w-full text-xs font-bold h-8 bg-slate-900 text-white hover:bg-slate-800">
                  Terapkan Filter
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* BOX RINGKASAN KAS */}
        <div className="grid gap-4 md:grid-cols-2 mb-6">
          <div className="p-4 bg-white rounded-xl border flex items-center justify-between shadow-sm">
            <div>
              <p className="text-xs text-muted-foreground uppercase font-semibold">Pemasukan Periode Ini</p>
              <p className="text-xl font-bold text-green-600 mt-1">{formatRupiah(totalPemasukan)}</p>
            </div>
            <ArrowUpRight className="w-5 h-5 text-green-500 bg-green-50 rounded" />
          </div>

          <div className="p-4 bg-white rounded-xl border flex items-center justify-between shadow-sm">
            <div>
              <p className="text-xs text-muted-foreground uppercase font-semibold">Pengeluaran Periode Ini</p>
              <p className="text-xl font-bold text-red-600 mt-1">{formatRupiah(totalPengeluaran)}</p>
            </div>
            <ArrowDownRight className="w-5 h-5 text-red-500 bg-red-50 rounded" />
          </div>
        </div>

        {/* GRAFIK VISUAL PANEL */}
        {filter !== "harian" && filteredTransaksi.length > 0 && (
          <div className="grid gap-6 md:grid-cols-3 mb-6">
            <div className="bg-white rounded-xl border shadow-sm p-5 md:col-span-2 flex flex-col h-80">
              <div className="flex items-center gap-2 mb-4">
                <BarChart3 className="w-4 h-4 text-slate-500" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">Tren Aliran Kas</h2>
              </div>
              <div className="flex-1 w-full text-[10px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={trenStats}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="tanggalLabel" tickLine={false} stroke="#64748b" />
                    <YAxis tickLine={false} stroke="#64748b" tickFormatter={(v) => `Rp ${v/1000}k`} />
                    <ChartTooltip formatter={(value) => formatRupiah(Number(value))} />
                    <Legend iconSize={10} wrapperStyle={{ paddingTop: "10px" }} />
                    <Bar dataKey="Pemasukan" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={30} />
                    <Line type="monotone" dataKey="Pengeluaran" stroke="#ef4444" strokeWidth={2.5} dot={{ r: 2 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-xl border shadow-sm p-5 flex flex-col h-80">
              <div className="flex items-center gap-2 mb-2">
                <PieIcon className="w-4 h-4 text-slate-500" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">Proporsi Kategori</h2>
              </div>
              {kategoriStats.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-xs text-muted-foreground">Tidak ada pengeluaran</div>
              ) : (
                <div className="flex-1 flex flex-col justify-center items-center relative text-[10px]">
                  <div className="w-full h-40">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={kategoriStats} innerRadius={50} outerRadius={70} paddingAngle={3} dataKey="value">
                          {kategoriStats.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={WARNA_KATEGORI[index % WARNA_KATEGORI.length]} />
                          ))}
                        </Pie>
                        <ChartTooltip formatter={(value) => formatRupiah(Number(value))} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 w-full mt-2 border-t pt-2 overflow-y-auto max-h-20">
                    {kategoriStats.map((entry, index) => (
                      <div key={entry.name} className="flex items-center gap-1.5 truncate">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: WARNA_KATEGORI[index % WARNA_KATEGORI.length] }} />
                        <span className="text-slate-600 font-medium truncate">{entry.name} ({entry.persentase}%)</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TABEL DATA UTAMA */}
        <div className="bg-white rounded-xl border shadow-sm p-6">
          <div className="flex items-center gap-2 mb-4">
            <Calendar className="w-5 h-5 text-slate-500" />
            <h2 className="text-lg font-bold">
              Daftar Transaksi ({
                filter === "harian" ? "Hari Ini" : 
                filter === "mingguan" ? "7 Hari Terakhir" : 
                filter === "bulanan" ? "Bulan Ini" : 
                `${appliedStartDate} s/d ${appliedEndDate}`
              })
            </h2>
          </div>

          {filteredTransaksi.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              Tidak ada catatan transaksi untuk periode ini.
            </p>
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
                  {filteredTransaksi.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 text-slate-600">{item.tanggal}</td>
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