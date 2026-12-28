/** Menunggu sebentar sebelum mencoba lagi, untuk sinyal ponsel yang putus-putus. */
const JEDA = [1000, 3000];

/** Mengunduh satu berkas sambil melaporkan jumlah byte yang sudah masuk. */
export async function unduh(alamat: string, maju: (byte: number) => void): Promise<Uint8Array<ArrayBuffer>> {
  for (let percobaan = 0; ; percobaan++) {
    try {
      const jawaban = await fetch(alamat);
      if (!jawaban.ok || !jawaban.body) throw new Error(`${alamat} menjawab ${jawaban.status}`);
      const potongan: Uint8Array[] = [];
      let jumlah = 0;
      const pembaca = jawaban.body.getReader();
      for (;;) {
        const { done, value } = await pembaca.read();
        if (done) break;
        potongan.push(value);
        maju((jumlah += value.length));
      }
      const isi = new Uint8Array(jumlah);
      let letak = 0;
      for (const p of potongan) {
        isi.set(p, letak);
        letak += p.length;
      }
      return isi;
    } catch (e) {
      if (percobaan >= JEDA.length) throw e;
      await new Promise((lanjut) => setTimeout(lanjut, JEDA[percobaan]));
    }
  }
}
