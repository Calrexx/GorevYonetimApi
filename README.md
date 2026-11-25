# Ekip Yönetim API'si

Çalışanları ve doğrudan çalışanlara atanan görevleri yönetmek için Node.js ve Express ile geliştirilmiş, JSON dosyası kullanan bir REST API'dir.

## Başlatma

```bash
npm install
npm start
```

Sunucu varsayılan olarak `http://localhost:3000` adresinde çalışır. Portu `PORT` ortam değişkeniyle değiştirebilirsiniz.

## API

Tüm uç noktaların kök adresi `http://localhost:3000/yonetimapi` şeklindedir. İstek gövdeleri JSON olmalıdır.

| İşlem | Uç nokta | Açıklama |
|---|---|---|
| GET, POST | `/employees` | Çalışanları listele veya oluştur |
| GET, PUT, PATCH, DELETE | `/employees/:id` | Çalışan kaydını görüntüle, güncelle veya sil |
| GET | `/employees/:id/tasks` | Çalışana atanmış görevleri listele |
| GET, POST | `/tasks` | Görevleri listele veya oluştur |
| GET, PUT, PATCH, DELETE | `/tasks/:id` | Görev kaydını görüntüle, güncelle veya sil |
| GET | `/reports/summary` | Görev özeti ve dağılım raporunu getir |

Başarılı bir çalışan veya görev silme isteği `200` durum koduyla `{"message":"Çalışan silindi."}` ya da `{"message":"Görev silindi."}` JSON yanıtını döndürür.

Görev listeleme uç noktası şu filtreleri destekler: `status`, `priority`, `employeeId`, `q`, `dueBefore` ve `dueAfter`. Tarih filtreleri `YYYY-MM-DD` biçimindedir. Örnek:

```text
localhost:3000/yonetimapi/tasks?status=devam%20ediyor&priority=yüksek
```

Rapor, isteğe bağlı `employeeId` filtresini kabul eder.

## Görev alanları

Görev oluştururken `title` ve geçerli bir `employeeId` zorunludur. `description`, `startDate` ve `dueDate` isteğe bağlıdır. Varsayılan durum `beklemede`, varsayılan öncelik `orta` olur.

Çalışan ve görev kimlikleri birbirinden bağımsız olarak `1`'den başlar. Yeni kayıtlar kullanılmayan en küçük pozitif kimliği alır; silinen kimlikler yeniden kullanılabilir. Görevlerdeki `employeeId` sayısal bir çalışan kimliğidir.

- Durumlar: `beklemede`, `devam ediyor`, `tamamlandı`, `engellendi`
- Öncelikler: `düşük`, `orta`, `yüksek`, `acil`

Görev oluşturma örneği (`employeeId` değerini önceden oluşturulmuş bir çalışan kimliğiyle değiştirin):

```json
{
  "title": "Rapor ekranını hazırla",
  "description": "İlerleme raporunu tamamla",
  "employeeId": 1,
  "priority": "yüksek",
  "dueDate": "2026-12-15"
}
```

