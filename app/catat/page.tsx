"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase"
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/app-sidebar"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

const KATEGORI_PENGELUARAN = [
  { value: "Makanan", label: "Makanan & Minuman" },
  { value: "Personal", label: "Personal" },
  { value: "Transportasi", label: "Transportasi" },
  { value: "Shopping", label: "Belanja" },
  { value: "Utilities", label: "Utilitas" },
  { value: "Health", label: "Kesehatan" },
  { value: "Kebutuhan", label: "Kebutuhan Rumah" },
  { value: "Investasi", label: "Investasi / Crypto" },
  { value: "Lainnya", label: "Lain-lain" },
]

const KATEGORI_PEMASUKAN = [
  { value: "Gaji", label: "Paycheck / Gaji" },
  { value: "Interest", label: "Interest" },
  { value: "Lainnya", label: "Lainnya" },
]

export default function CatatPage() {
  const router = useRouter()
  const supabase = createClient()
  
  const [userId, setUserId] = useState<string | null>(null)
  const [judul, setJudul] = useState("")
  const [nominal, setNominal] = useState("") 
  const [tipe, setTipe] = useState<"pengeluaran" | "pemasukan">("pengeluaran")
  const [kategori, setKategori] = useState("Makanan")
  const [tanggal, setTanggal] = useState(new Date().toISOString().split('T')[0])
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState({ text: "", isError: false })

  useEffect(() => {
    const checkUser = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push("/login")
      } else {
        setUserId(user.id)
      }
    }
    checkUser()
  }, [router, supabase])

  // 1. HELPER: Auto Capitalize Setiap Awal Kata (Title Case)
  const handleJudulChange = (value: string) => {
    const capitalized = value.replace(/\b\w/g, (char) => char.toUpperCase())
    setJudul(capitalized)
  }

  // 2. HELPER: Format Angka dengan Titik Ribuan (IDR Masking)
  const handleNominalChange = (value: string) => {
    // Hapus semua karakter selain angka
    const cleanNumber = value.replace(/\D/g, "")
    if (!cleanNumber) {
      setNominal("")
      return
    }
    // Format dengan locale Amerika (koma sebagai pemisah ribuan)
    const formatted = new Intl.NumberFormat("en-US").format(parseInt(cleanNumber))
    setNominal(formatted)
  }

  const handleTipeChange = (newTipe: "pengeluaran" | "pemasukan") => {
    setTipe(newTipe)
    if (newTipe === "pemasukan") {
      setKategori("Gaji")
    } else {
      setKategori("Makanan")
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!userId) return

    setLoading(true)
    setMessage({ text: "", isError: false })

    // Bersihkan titik dari nominal sebelum disimpan sebagai angka bersih ke database
    const rawNominal = parseFloat(nominal.replace(/\D/g, ""))

    const { error } = await supabase.from("transaksi").insert([
      {
        user_id: userId,
        judul,
        nominal: rawNominal,
        kategori,
        tipe,
        tanggal
      }
    ])

    setLoading(false)

    if (error) {
      setMessage({ text: `Gagal menyimpan: ${error.message}`, isError: true })
    } else {
      setMessage({ text: "Transaksi berhasil dicatat!", isError: false })
      setJudul("")
      setNominal("")
    }
  }

  const opsiKategoriAktif = tipe === "pengeluaran" ? KATEGORI_PENGELUARAN : KATEGORI_PEMASUKAN

  return (
    <SidebarProvider>
      <AppSidebar />
      <main className="p-6 w-full bg-slate-50 min-h-screen font-mono">
        <div className="flex items-center gap-4 mb-8">
          <SidebarTrigger />
          <h1 className="text-3xl font-bold tracking-tight">Catat Keuangan</h1>
        </div>

        <div className="max-w-2xl mx-auto">
          <Card>
            <CardHeader>
              <CardTitle>Tambah Transaksi Baru</CardTitle>
              <CardDescription>Silakan masukkan detail pemasukan atau pengeluaran Anda.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                {message.text && (
                  <div className={`p-3 text-sm rounded-lg border ${
                    message.isError 
                      ? "text-red-600 bg-red-50 border-red-200" 
                      : "text-green-600 bg-green-50 border-green-200"
                  }`}>
                    {message.text}
                  </div>
                )}

                {/* Switch Tipe */}
                <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    className={`py-2 text-sm font-medium rounded-md transition-all ${tipe === "pengeluaran" ? "bg-white shadow-sm text-red-600" : "text-slate-600"}`}
                    onClick={() => handleTipeChange("pengeluaran")}
                  >
                    Pengeluaran (-)
                  </button>
                  <button
                    type="button"
                    className={`py-2 text-sm font-medium rounded-md transition-all ${tipe === "pemasukan" ? "bg-white shadow-sm text-green-600" : "text-slate-600"}`}
                    onClick={() => handleTipeChange("pemasukan")}
                  >
                    Pemasukan (+)
                  </button>
                </div>

                {/* Judul */}
                <div className="space-y-2">
                  <Label htmlFor="judul">Nama Transaksi / Keterangan</Label>
                  <Input
                    id="judul"
                    placeholder={tipe === "pengeluaran" ? "Contoh: Ayam Geprek Nganjuk" : "Contoh: Gaji Bulanan"}
                    value={judul}
                    onChange={(e) => handleJudulChange(e.target.value)}
                    required
                  />
                </div>

                {/* Nominal */}
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <Label htmlFor="nominal">Nominal (Rp)</Label>
                  </div>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-slate-400 text-sm">Rp</span>
                    <Input
                      id="nominal"
                      type="text"
                      className="pl-9 font-bold text-lg text-slate-800"
                      placeholder="0"
                      value={nominal}
                      onChange={(e) => handleNominalChange(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Kategori */}
                  <div className="space-y-2">
                    <Label htmlFor="kategori">Kategori</Label>
                    <select
                      id="kategori"
                      className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      value={kategori}
                      onChange={(e) => setKategori(e.target.value)}
                    >
                      {opsiKategoriAktif.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Tanggal */}
                  <div className="space-y-2">
                    <Label htmlFor="tanggal">Tanggal</Label>
                    <Input
                      id="tanggal"
                      type="date"
                      value={tanggal}
                      onChange={(e) => setTanggal(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <Button type="submit" className="w-full mt-4" disabled={loading}>
                  {loading ? "Menyimpan..." : "Simpan Transaksi"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>
    </SidebarProvider>
  )
}