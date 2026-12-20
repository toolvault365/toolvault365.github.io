# กฎการทำงานกับ ToolVault365

อ่าน `HANDOVER.md` และโค้ดที่เกี่ยวข้องก่อนแก้ ตรวจ `git status` และรักษาการแก้ไขที่มีอยู่

1. ทุกครั้งที่แก้แอป ให้อัปเดตคู่มือในแอปที่ handler `help` ใน `main.js` และเพิ่มบันทึกในหัวข้อ **บันทึกการเปลี่ยนแปลง** ของ `HANDOVER.md` ซึ่งเป็น Markdown ไม่มีตัวแปร
2. เพิ่ม `version` ใน `package.json` และปรับ `?v=...` ของ `app.js` กับ `app.css` ใน `index.html` เวอร์ชันที่แสดงใช้ตัวแปร `version` ที่ import จาก package.json
3. แก้ไฟล์ต้นฉบับแล้วรัน `pnpm build` ให้ `app.js`, `app.css` และ `THIRD-PARTY.txt` ตรงกับต้นฉบับ ตรวจ `node --test places.test.mjs` และทดสอบส่วนที่แก้ก่อนส่งงาน
4. รักษาข้อมูลเดิมและความเข้ากันได้ของ field, ID, QR และรูป ห้ามลบหรือย้ายข้อมูลจริงโดยไม่มีแผนรองรับ ใช้ transaction กับข้อมูลที่ต้องเปลี่ยนพร้อมกัน และตรวจสถานะก่อนเขียนซ้ำ
5. UI ใช้ภาษาไทย วันที่แสดงปี ค.ศ. และคำนวณวันด้วยเขตเวลา Asia/Bangkok ตาม `day` ใน `store.js`
6. Stack เป็น JavaScript ES modules, HTML, CSS, esbuild, Firebase Auth และ Firestore โครงการ `toolvault365-e2150` การเข้าใช้จริงผ่าน Google และ `allowed` ใน `firebase.js` ยอมรับ `rerk.th@gmail.com` ตาม hash ที่ตรวจในโค้ด สิทธิ์ใน rules ที่เผยแพร่ยังไม่ยืนยัน
7. ห้ามใส่รหัสผ่าน token หรือ service account key ใน repo ตรวจ rules จริงก่อนเปลี่ยนสิทธิ์หรือเพิ่มทีม และอัปเดตเอกสารเมื่อพฤติกรรมหรือโครงสร้างข้อมูลเปลี่ยน
