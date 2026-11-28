"use client";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { motion } from 'framer-motion';
import { 
  Shield, 
  Sword, 
  Heart, 
  ArrowLeft, 
  Swords, 
  Box, 
  Eye, 
  Flame, 
  LogOut,
  RotateCcw
} from 'lucide-react';
import Link from 'next/link';
import { SVGVirus } from '@/components/ui/SVGVirus';
import { sfx } from '@/utils/sound';
import { useAuth } from '@/contexts/AuthContext';
import { useLiveTracking } from '@/hooks/useLiveTracking';
import { awardDailyCappedExp, getDailyExpInfo, DailyExpInfo } from '@/lib/dailyExpCap';

// Dynamic 3D Models for Boss Colosseum
const VirusViewer3D = dynamic(() => import('@/components/ui/VirusViewer3D'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex flex-col items-center justify-center text-red-400 font-mono text-xs gap-2">
      <div className="w-7 h-7 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
      <span className="text-[10px] tracking-widest uppercase">SUMMONING 3D BOSS...</span>
    </div>
  )
});

const PlayerSentinel3D = dynamic(() => import('@/components/ui/PlayerSentinel3D'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex flex-col items-center justify-center text-emerald-400 font-mono text-xs gap-2">
      <div className="w-7 h-7 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      <span className="text-[10px] tracking-widest uppercase">CHARGING SENTINEL...</span>
    </div>
  )
});

// Thai Localized Data for Boss Battle
// Thai Localized Data for Boss Battle covering key curriculum chapters
const BOSSES = [
  {
    name: "Rabies Virus (Lyssavirus)",
    chapter: 10,
    chapterTitle: "Rhabdoviridae & Birnaviridae",
    maxHp: 100,
    virusType: 'rabies',
    glow: 'rgba(239, 68, 68, 0.6)',
    questions: [
      {
        q: "รูปร่างที่คลาสสิกที่สุดของไวรัสพิษสุนัขบ้า (Rabies) เมื่อดูผ่านกล้องจุลทรรศน์อิเล็กตรอนคืออะไร?",
        choices: ["รูปร่างยี่สิบหน้า (Icosahedral)", "รูปร่างคล้ายกระสุนปืน (Bullet-shaped)", "รูปร่างทรงกลม (Spherical)", "รูปร่างคล้ายเส้นด้าย (Filamentous)"],
        answer: "รูปร่างคล้ายกระสุนปืน (Bullet-shaped)",
        damage: 40
      },
      {
        q: "ข้อใดต่อไปนี้ ไม่ใช่ เส้นทางการแพร่กระจายโดยทั่วไปของโรคพิษสุนัขบ้า?",
        choices: ["โดนสัตว์ที่ติดเชื้อกัด", "สูดดมละอองฝอยในถ้ำค้างคาว", "โดนยุงกัด", "การปลูกถ่ายอวัยวะ (หายากมาก)"],
        answer: "โดนยุงกัด",
        damage: 30
      },
      {
        q: "Inclusion bodies ใดที่พบในเซลล์ประสาทและเป็นลักษณะเฉพาะเจาะจง (pathognomonic) ของโรคพิษสุนัขบ้า?",
        choices: ["Negri bodies", "Guarnieri bodies", "Cowdry Type A", "Bollinger bodies"],
        answer: "Negri bodies",
        damage: 30
      }
    ]
  },
  {
    name: "PEDV (Porcine Epidemic Diarrhea Virus)",
    chapter: 9,
    chapterTitle: "Coronaviridae",
    maxHp: 150,
    virusType: 'corona',
    glow: 'rgba(234, 179, 8, 0.6)',
    questions: [
      { q: "PEDV จัดอยู่ในกลุ่มไวรัสชนิดใด?", choices: ["Alphacoronavirus", "Betacoronavirus", "Gammacoronavirus", "Deltacoronavirus"], answer: "Alphacoronavirus", damage: 40 },
      { q: "อาการทางคลินิกที่เด่นชัดที่สุดของ PEDV ในลูกสุกรแรกเกิดคืออะไร?", choices: ["ไอและหอบรุนแรง", "ท้องเสียเป็นน้ำรุนแรงและอาเจียน", "มีตุ่มน้ำใสตามผิวหนัง", "แท้งลูกในช่วงท้ายของการตั้งท้อง"], answer: "ท้องเสียเป็นน้ำรุนแรงและอาเจียน", damage: 40 },
      { q: "การจัดการใดมีประสิทธิภาพสูงสุดในการหยุดการระบาดของ PEDV ในระยะสั้น?", choices: ["การทำ Feedback ให้แม่สุกร", "การฉีดยาปฏิชีวนะให้ลูกสุกร", "การให้วิตามินซีผสมน้ำ", "การเพิ่มอุณหภูมิในโรงเรือน"], answer: "การทำ Feedback ให้แม่สุกร", damage: 40 },
      { q: "เซลล์เป้าหมายหลักของเชื้อ PEDV ในร่างกายสุกรคือเซลล์ใด?", choices: ["Macrophage ในปอด", "Enterocyte ในลำไส้เล็ก", "Neuron ในสมอง", "Hepatocyte ในตับ"], answer: "Enterocyte ในลำไส้เล็ก", damage: 30 }
    ]
  },
  {
    name: "FMD (Foot and Mouth Disease Virus)",
    chapter: 13,
    chapterTitle: "Picornaviridae & Caliciviridae",
    maxHp: 200,
    virusType: 'picorna',
    glow: 'rgba(168, 85, 247, 0.6)',
    questions: [
      { q: "FMD จัดอยู่ในแฟมิลี (Family) ใด?", choices: ["Picornaviridae", "Flaviviridae", "Coronaviridae", "Paramyxoviridae"], answer: "Picornaviridae", damage: 40 },
      { q: "รอยโรคเฉพาะของโรค FMD ที่พบในโคคืออะไร?", choices: ["จุดเลือดออกที่ไต (Turkey egg kidney)", "ตุ่มน้ำใส (Vesicle) ที่ริมฝีปากและไรกีบ", "ต่อมน้ำเหลืองโตทั่วร่างกาย", "เยื่อบุตาอักเสบรุนแรง"], answer: "ตุ่มน้ำใส (Vesicle) ที่ริมฝีปากและไรกีบ", damage: 40 },
      { q: "สัตว์ชนิดใดสามารถเป็นพาหะอมโรค (Carrier) ของเชื้อ FMD ได้นานที่สุด?", choices: ["สุกร", "โค", "ควาย", "ม้า"], answer: "ควาย", damage: 40 },
      { q: "การเก็บตัวอย่างเพื่อส่งตรวจ FMD ที่ดีที่สุดคือข้อใด?", choices: ["เลือดครบส่วน", "ผนังของตุ่มน้ำใส (Epithelium) ที่เพิ่งแตก", "อุจจาระ", "น้ำเชื้อ"], answer: "ผนังของตุ่มน้ำใส (Epithelium) ที่เพิ่งแตก", damage: 40 },
      { q: "FMD Serotype ใดที่ ไม่พบ การระบาดในประเทศไทย?", choices: ["O", "A", "Asia 1", "SAT 1"], answer: "SAT 1", damage: 40 }
    ]
  },
  {
    name: "ASFV (African Swine Fever Virus)",
    chapter: 5,
    chapterTitle: "Poxviridae & Asfarviridae",
    maxHp: 200,
    virusType: 'asfar',
    glow: 'rgba(239, 68, 68, 0.8)',
    questions: [
      { q: "เชื้อ African Swine Fever Virus (ASFV) จัดเป็นไวรัสชนิดใด?", choices: ["Large enveloped dsDNA virus (Arbovirus)", "Small naked ssRNA virus", "Retrovirus", "Circular ssDNA virus"], answer: "Large enveloped dsDNA virus (Arbovirus)", damage: 50 },
      { q: "พาหะนำโรคทางชีวภาพ (Biological vector) ในธรรมชาติของเชื้อ ASFV คืออะไร?", choices: ["เห็บอ่อน (Ornithodoros soft tick)", "ยุงรำคาญ (Culex)", "หมัดสุนัข (Ctenocephalides)", "ไรไก่ (Dermanyssus)"], answer: "เห็บอ่อน (Ornithodoros soft tick)", damage: 50 },
      { q: "รอยโรคเด่นที่พบในทางพยาธิสภาพของสุกรที่ป่วยเป็น ASF เฉียบพลันคืออะไร?", choices: ["ม้ามโตสีดำคล้ำขนาดใหญ่ (Splenomegaly) และจุดเลือดออกที่ไต", "ตับแข็งเป็นก้อน", "เยื่อหุ้มสมองหนาตัว", "ลำไส้บิดเป็นเกลียว"], answer: "ม้ามโตสีดำคล้ำขนาดใหญ่ (Splenomegaly) และจุดเลือดออกที่ไต", damage: 50 },
      { q: "วัคซีน ASF ในปัจจุบันมีสถานะการใช้งานอย่างไรในฟาร์มทั่วไป?", choices: ["ยังไม่มีวัคซีนมาตรฐานที่มีความปลอดภัยและได้รับการรับรองในวงกว้างระดับสากล", "มีวัคซีนเชื้อตายแบบฉีดป้องกันโรคได้อย่างสมบูรณ์และได้รับอนุญาตให้ใช้ทั่วโลก", "มีวัคซีนเชื้อเป็นดัดแปลงพันธุกรรมแบบพ่นละอองฝอยให้เกษตรกรใช้งานได้ฟรี", "ใช้วัคซีนรวมภูมิคุ้มกันพร้อมกับวัคซีนป้องกันโรค PRRS และ PCV2 ได้อย่างปลอดภัย"], answer: "ยังไม่มีวัคซีนมาตรฐานที่มีความปลอดภัยและได้รับการรับรองในวงกว้างระดับสากล", damage: 50 }
    ]
  },
  {
    name: "CDV (Canine Distemper Virus)",
    chapter: 7,
    chapterTitle: "Paramyxoviridae",
    maxHp: 200,
    virusType: 'paramyxo',
    glow: 'rgba(59, 130, 246, 0.8)',
    questions: [
      { q: "Canine Distemper Virus (CDV) จัดอยู่ในจีนัส (Genus) ใด?", choices: ["Morbillivirus", "Lyssavirus", "Pestivirus", "Enterovirus"], answer: "Morbillivirus", damage: 50 },
      { q: "รอยโรคทางผิวหนังอันเป็นเอกลักษณ์ของโรคไข้หัดสุนัขเรื้อรังคืออะไร?", choices: ["Hyperkeratosis บริเวณฝ่าเท้าและจมูก (Hard pad)", "ตุ่มหนองรอบสะดือ", "ขนร่วงเป็นวงกลม", "แผลหลุมที่ลิ้น"], answer: "Hyperkeratosis บริเวณฝ่าเท้าและจมูก (Hard pad)", damage: 50 },
      { q: "อาการทางระบบประสาทที่จำเพาะอย่างยิ่งของโรคไข้หัดสุนัขคืออะไร?", choices: ["Myoclonus (กล้ามเนื้อกระตุกเป็นจังหวะ)", "ตาบอดข้างเดียวเฉียบพลัน", "เดินวนซ้ายตลอดเวลา", "คอบิดถาวร"], answer: "Myoclonus (กล้ามเนื้อกระตุกเป็นจังหวะ)", damage: 50 },
      { q: "ลักษณะ Inclusion bodies ของไวรัส CDV สามารถพบได้ที่ใดในเซลล์?", choices: ["พบได้ทั้งในนิวเคลียสและไซโทพลาสซึม (Both intranuclear & intracytoplasmic)", "เฉพาะในนิวเคลียสเท่านั้น", "เฉพาะในไซโทพลาสซึมเท่านั้น", "ไม่สร้าง Inclusion bodies"], answer: "พบได้ทั้งในนิวเคลียสและไซโทพลาสซึม (Both intranuclear & intracytoplasmic)", damage: 50 }
    ]
  },
  {
    name: "H5N1 Avian Influenza Virus (HPAI)",
    chapter: 8,
    chapterTitle: "Orthomyxoviridae",
    maxHp: 200,
    virusType: 'orthomyxo',
    glow: 'rgba(239, 68, 68, 0.9)',
    questions: [
      { q: "จีโนมของเชื้อไวรัสไข้หวัดใหญ่สัตว์ปีก (Avian Influenza) มีลักษณะสำคัญอย่างไร?", choices: ["ลบสายเดี่ยวแยกเป็น 8 ท่อน (-ssRNA 8 segments)", "บวกสายเดี่ยวท่อนเดียว (+ssRNA non-segmented)", "DNA สายคู่ทรงกลม (Circular dsDNA)", "RNA สายคู่ 10-12 ท่อน (dsRNA)"], answer: "ลบสายเดี่ยวแยกเป็น 8 ท่อน (-ssRNA 8 segments)", damage: 50 },
      { q: "ปรากฏการณ์ Antigenic Shift ที่ทำให้เกิดสายพันธุ์ระบาดใหญ่ (Pandemic) เกิดจากกลไกใด?", choices: ["Genetic Reassortment ระหว่างสองสายพันธุ์ในเซลล์เดียวกัน", "การกลายพันธุ์สะสมทีละเบสของยีน HA", "การติดเชื้อซ้ำซ้อนของแบคทีเรีย", "การตัดต่อยีนด้วยสัตวแพทย์"], answer: "Genetic Reassortment ระหว่างสองสายพันธุ์ในเซลล์เดียวกัน", damage: 50 },
      { q: "โปรตีนเปลือกนอกคู่ใดที่มีบทบาทสำคัญในการเกาะติด (Attachment) และการหลุดออกจากเซลล์ (Release)?", choices: ["Hemagglutinin (HA) และ Neuraminidase (NA)", "Spike (S) และ Envelope (E)", "Glycoprotein G และ Matrix M", "Fusion (F) และ Attachment (G)"], answer: "Hemagglutinin (HA) และ Neuraminidase (NA)", damage: 50 },
      { q: "รอยโรคเด่นชัดในสัตว์ปีกที่ติดเชื้อ HPAI สายพันธุ์รุนแรงคือข้อใด?", choices: ["หงอนและเหนียงบวมคล้ำ จุดเลือดออกที่แข้งและอวัยวะภายใน", "ตุ่มหูดแห้งที่หงอน", "ตาขุ่นขาวข้างเดียว", "ข้อเข่าหน้าบวมโต"], answer: "หงอนและเหนียงบวมคล้ำ จุดเลือดออกที่แข้งและอวัยวะภายใน", damage: 50 }
    ]
  },
  {
    name: "CPV-2 (Canine Parvovirus)",
    chapter: 3,
    chapterTitle: "Parvoviridae",
    maxHp: 200,
    virusType: 'parvo',
    glow: 'rgba(168, 85, 247, 0.8)',
    questions: [
      { q: "ลักษณะทางโครงสร้างของ Canine Parvovirus ข้อใดถูกต้อง?", choices: ["Naked icosahedral ssDNA ขนาดเล็ก ทนทานต่อสิ่งแวดล้อมสูง", "Enveloped ssRNA ขนาดใหญ่ ไวต่อน้ำยาฆ่าเชื้อ", "Circular dsDNA ขนาดใหญ่", "Enveloped dsRNA"], answer: "Naked icosahedral ssDNA ขนาดเล็ก ทนทานต่อสิ่งแวดล้อมสูง", damage: 50 },
      { q: "Canine Parvovirus ต้องการเซลล์เป้าหมายที่มีลักษณะเฉพาะแบบใดในการแบ่งตัว?", choices: ["เซลล์ที่มีการแบ่งตัวอย่างรวดเร็ว (Rapidly dividing cells เช่น Crypt & Bone marrow)", "เซลล์ประสาทสมองและไขสันหลังที่โตเต็มที่และหยุดกระบวนการแบ่งเซลล์ถาวร (Neurons)", "เซลล์ไขมันใต้ชั้นผิวหนังและผนังหลอดเลือดแดงส่วนปลายที่อยู่นิ่ง (Adipocytes)", "เซลล์เนื้อเยื่อกระดูกและกระดูกอ่อนที่มีอัตราการสร้างสารเคลือบผิวเซลล์ต่ำ (Osteocytes)"], answer: "เซลล์ที่มีการแบ่งตัวอย่างรวดเร็ว (Rapidly dividing cells เช่น Crypt & Bone marrow)", damage: 50 },
      { q: "การทำลายเซลล์ในหลุมเยื่อบุลำไส้ (Intestinal crypt cells) ส่งผลให้เกิดพยาธิสภาพใด?", choices: ["ลำไส้อักเสบถ่ายเป็นเลือดสดรุนแรง (Hemorrhagic enteritis) และการฝ่อของวิลไล", "การเกิดแผลหลุมเฉพาะที่ในกระเพาะอาหารส่วนต้นร่วมกับภาวะกลืนอาหารลำบากเรื้อรัง", "การสะสมของตะกอนนิ่วจนเกิดการอุดตันในระบบทางเดินอาหารและถุงน้ำดีอักเสบเฉียบพลัน", "ภาวะลำไส้กลืนกันแบบไม่สมบูรณ์ที่เกิดจากการบีบตัวผิดจังหวะของกล้ามเนื้อเรียบ"], answer: "ลำไส้อักเสบถ่ายเป็นเลือดสดรุนแรง (Hemorrhagic enteritis) และการฝ่อของวิลไล", damage: 50 },
      { q: "น้ำยาฆ่าเชื้อใดที่สามารถทำลายไวรัส Parvovirus ที่ไม่มีเปลือกหุ้มได้อย่างมีประสิทธิภาพ?", choices: ["Sodium hypochlorite (น้ำยาฟอกขาว/Bleach เจือจาง 1:30 ออกฤทธิ์ออกซิไดซ์โครงสร้าง)", "Ethyl alcohol 70% ชนิดมาตรฐานที่ใช้ในการเช็ดทำความสะอาดบาดแผลและเครื่องมือแพทย์", "สารละลายน้ำสบู่ผสมผงซักฟอกและสารลดแรงตึงผิวชนิดประจุบวกสำหรับล้างคราบไขมัน", "สารละลาย Normal saline 0.9% ผสมสารสกัดยูคาลิปตัสเพื่อฆ่าเชื้อแบคทีเรียบนพื้นผิว"], answer: "Sodium hypochlorite (น้ำยาฟอกขาว/Bleach เจือจาง 1:30 ออกฤทธิ์ออกซิไดซ์โครงสร้าง)", damage: 50 }
    ]
  },
  {
    name: "PRRSV (Blue-Ear Pig Virus)",
    chapter: 14,
    chapterTitle: "Arteriviridae",
    maxHp: 200,
    virusType: 'arterivirus',
    glow: 'rgba(56, 189, 248, 0.8)',
    questions: [
      { q: "PRRSV จัดเป็นไวรัสชนิดใด?", choices: ["Enveloped positive-sense ssRNA (+ssRNA)", "Naked dsDNA", "Negative-sense ssRNA (-ssRNA)", "Double-stranded RNA (dsRNA)"], answer: "Enveloped positive-sense ssRNA (+ssRNA)", damage: 50 },
      { q: "เซลล์เป้าหมายหลักที่ PRRSV ชอบเข้าทำลายและแบ่งตัวในระบบหายใจสุกรคือเซลล์ใด?", choices: ["Porcine Alveolar Macrophages (PAMs)", "Ciliated epithelial cells", "Red blood cells (Erythrocytes)", "Neutrophils"], answer: "Porcine Alveolar Macrophages (PAMs)", damage: 50 },
      { q: "กลุ่มอาการเด่นชัดทางระบบสืบพันธุ์ที่เกิดจาก PRRSV ในเล้าแม่พันธุ์คืออะไร?", choices: ["การแท้งลูกระยะท้ายคลอด (Late-term abortion) และลูกหมูมัมมี่", "เป็นสัดเงียบถาวร", "คลอดลูกตัวใหญ่ผิดปกติ", "มดลูกอักเสบหลังคลอด 2 เดือน"], answer: "การแท้งลูกระยะท้ายคลอด (Late-term abortion) และลูกหมูมัมมี่", damage: 50 },
      { q: "กลยุทธ์การจัดการฝูงแม่สุกรเพื่อตัดวงจรและกำจัดเชื้อ PRRS ภายในฟาร์มคือข้อใด?", choices: ["การปิดฝูง (Herd closure) นานอย่างน้อย 200 วัน ร่วมกับระบบ All-in All-out", "การนำสุกรสาวทดแทนจากแหล่งภายนอกเข้ามาหมุนเวียนในเล้าคลอดอย่างต่อเนื่องทุกสัปดาห์", "การฉีดยาปฏิชีวนะกลุ่มแมคโครไลด์ให้แม่สุกรทุกตัวในฝูงอย่างต่อเนื่องตลอดวงรอบชีวิต", "การงดให้น้ำสุกรในเวลากลางวันเพื่อลดความชื้นสะสมและป้องกันการกระจายตัวของละอองลอย"], answer: "การปิดฝูง (Herd closure) นานอย่างน้อย 200 วัน ร่วมกับระบบ All-in All-out", damage: 50 }
    ]
  },
  {
    name: "BoHV-1 (Infectious Bovine Rhinotracheitis)",
    chapter: 4,
    chapterTitle: "Herpesviridae",
    maxHp: 200,
    virusType: 'herpes',
    glow: 'rgba(234, 88, 12, 0.8)',
    questions: [
      { q: "ไวรัสในตระกูล Herpesviridae มีคุณสมบัติเด่นเฉพาะตัวในข้อใดหลังจากการติดเชื้อระยะแรก?", choices: ["การแฝงตัวตลอดชีวิต (Latency) ในปมประสาทรับความรู้สึกและกำเริบเมื่อเครียด", "การสลายตัวและถูกระบบภูมิคุ้มกันกำจัดจนหมดสิ้นไปจากร่างกาย 100% ภายใน 2 สัปดาห์", "การเปลี่ยนสารพันธุกรรมจาก DNA เป็นสาย RNA เพื่อหลบเลี่ยงการตรวจจับของ T-cells", "การกดภูมิคุ้มกันถาวรโดยไม่กระตุ้นให้ร่างกายสร้างแอนติบอดีจำเพาะใดๆ ในกระแสเลือด"], answer: "การแฝงตัวตลอดชีวิต (Latency) ในปมประสาทรับความรู้สึกและกำเริบเมื่อเครียด", damage: 50 },
      { q: "รอยโรคเด่นชัดในระบบทางเดินหายใจของโคที่ติดเชื้อ BoHV-1 คืออะไร?", choices: ["เยื่อบุโพรงจมูกอักเสบแดงจัดเป็นเนื้อตาย (Red nose)", "ตุ่มน้ำใสที่กีบเท้า", "แผลหลุมรูปวงกลมที่เต้านม", "ปอดโป่งพองมีลมรั่ว"], answer: "เยื่อบุโพรงจมูกอักเสบแดงจัดเป็นเนื้อตาย (Red nose)", damage: 50 },
      { q: "ปมประสาท (Ganglion) ใดที่เป็นแหล่งแฝงตัวหลักของ BoHV-1 ในระบบประสาทของโค?", choices: ["Trigeminal ganglion", "Dorsal root ganglion ที่เอว", "Sympathetic chain ganglion", "Ciliary ganglion"], answer: "Trigeminal ganglion", damage: 50 },
      { q: "Inclusion bodies ของเชื้อไวรัสกลุ่ม Herpesvirus มักพบที่ตำแหน่งใดในเซลล์?", choices: ["Intranuclear inclusion bodies (Cowdry type A)", "Intracytoplasmic inclusion bodies", "ไม่พบ Inclusion bodies", "พบเฉพาะในถุงน้ำดี"], answer: "Intranuclear inclusion bodies (Cowdry type A)", damage: 50 }
    ]
  },
  {
    name: "FeLV / FIV Retroviral Complex",
    chapter: 6,
    chapterTitle: "Retroviridae",
    maxHp: 200,
    virusType: 'retro',
    glow: 'rgba(168, 85, 247, 0.8)',
    questions: [
      { q: "เอนไซม์จำเพาะที่ไวรัส Retrovirus ต้องใช้ในการเปลี่ยน RNA เป็น DNA คือเอนไซม์ใด?", choices: ["Reverse Transcriptase (RNA-dependent DNA polymerase)", "RNA Polymerase II", "DNA Ligase", "Topoisomerase"], answer: "Reverse Transcriptase (RNA-dependent DNA polymerase)", damage: 50 },
      { q: "เซลล์เป้าหมายหลักที่ถูกทำลายในแมวที่ติดเชื้อ Feline Immunodeficiency Virus (FIV) คืออะไร?", choices: ["CD4+ T lymphocytes", "B lymphocytes", "Erythrocytes", "Platelets"], answer: "CD4+ T lymphocytes", damage: 50 },
      { q: "การวินิจฉัยโรค FeLV ในคลินิกสัตว์เลี้ยงนิยมตรวจหาองค์ประกอบใดเป็นหลัก?", choices: ["FeLV p27 Capsid Antigen ในกระแสเลือด", "Antibody ต่อ FeLV", "เอนไซม์ย่อยไขมัน", "เกล็ดเลือด"], answer: "FeLV p27 Capsid Antigen ในกระแสเลือด", damage: 50 },
      { q: "การถ่ายทอดเชื้อ FeLV ในแมวมักเกิดขึ้นผ่านช่องทางใดที่สำคัญที่สุด?", choices: ["น้ำลายจากการเลียแต่งตัวให้กัน (Friendly grooming) และการกินชามน้ำอาหารร่วมกัน", "ละอองลอยฝอยในอากาศระยะไกลเกินกว่า 1 กิโลเมตรจากสิ่งแวดล้อมภายนอกอาคาร", "ยุงรำคาญและแมลงดูดเลือดชนิดต่างๆ ที่เป็นพาหะนำโรคทางชีวภาพระหว่างแมวป่วย", "สารอาหารและวิตามินสังเคราะห์ในอาหารเม็ดสำเร็จรูปที่มีการปนเปื้อนอนุภาคไวรัส"], answer: "น้ำลายจากการเลียแต่งตัวให้กัน (Friendly grooming) และการกินชามน้ำอาหารร่วมกัน", damage: 50 }
    ]
  }
];


const PLAYER_MAX_HP = 100;

function fisherYatesShuffle<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const formatBossQuestions = (bossQuestions: any[]) => {
  return fisherYatesShuffle(
    bossQuestions.map(q => ({
      ...q,
      choices: fisherYatesShuffle(q.choices || []),
    }))
  );
};

export default function BossBattle() {
  const { appUser } = useAuth();
  const [currentBossIndex, setCurrentBossIndex] = useState(0);
  const currentBoss = BOSSES[currentBossIndex];

  // Deterministic initial state (hydration-safe), shuffled on client mount
  const [questions, setQuestions] = useState(() => currentBoss.questions);
  const [bossHp, setBossHp] = useState(currentBoss.maxHp);
  const [playerHp, setPlayerHp] = useState(PLAYER_MAX_HP);
  const [currentQ, setCurrentQ] = useState(0);
  const [streak, setStreak] = useState(0);
  const [battleState, setBattleState] = useState<'idle' | 'attacking' | 'damaged' | 'victory' | 'defeat' | 'transitioning'>('idle');
  const [damageText, setDamageText] = useState<{ value: number; type: 'boss' | 'player'; isCrit?: boolean } | null>(null);
  const [dailyInfo, setDailyInfo] = useState<DailyExpInfo | null>(null);

  // Client-side accumulated raid progress (1 single Firestore write on finishRaid!)
  const [defeatedInRun, setDefeatedInRun] = useState<string[]>([]);
  const [defeatedAllTime, setDefeatedAllTime] = useState<string[]>([]);
  const [totalAwardedExp, setTotalAwardedExp] = useState(0);
  const [awardedBiomass, setAwardedBiomass] = useState(0);
  const [arenaViewMode, setArenaViewMode] = useState<'3d' | '2d'>('3d');
  const hasAwardedRef = useRef(false);

  useLiveTracking(
    'boss-battle',
    `ด่าน: ${currentBossIndex + 1}/${BOSSES.length} | เลือดบอส: ${bossHp}/${currentBoss.maxHp} | เลือดผู้เล่น: ${playerHp}/${PLAYER_MAX_HP}`
  );

  // Hydration-safe shuffle + load defeated bosses from localStorage (0 Firestore reads)
  useEffect(() => {
    setQuestions(formatBossQuestions(BOSSES[0].questions));
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('virusgo_defeated_bosses');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setDefeatedAllTime(parsed);
        }
      } catch (_) {}
    }
  }, []);

  // Fetch daily cap once on mount (1 Read)
  useEffect(() => {
    if (appUser) {
      getDailyExpInfo(appUser.uid, 'boss-battle').then(setDailyInfo);
    }
  }, [appUser]);

  // Single batched Firestore commit when raid ends (reduces 21 reads + 20 writes -> 2 reads + 2 writes!)
  const finishRaid = useCallback(
    async (outcome: 'victory' | 'defeat', defeatedList: string[]) => {
      setBattleState(outcome);
      const intendedExp = defeatedList.length * 50;
      if (!appUser || hasAwardedRef.current || intendedExp <= 0) return;

      hasAwardedRef.current = true;
      try {
        const res = await awardDailyCappedExp(
          appUser.uid,
          'boss-battle',
          `Boss Raid (${defeatedList.length} บอส: ${defeatedList.slice(0, 2).join(', ')})`,
          intendedExp,
          intendedExp
        );
        setTotalAwardedExp(res.awardedExp);
        setAwardedBiomass(res.awardedExp > 0 ? Math.max(5, Math.round(res.awardedExp * 0.8)) : 0);
        setDailyInfo(prev =>
          prev
            ? {
                ...prev,
                earnedToday: prev.earnedToday + res.awardedExp,
                remainingToday: res.remainingCap,
                isCapped: res.isCapped,
              }
            : null
        );
      } catch (e) {
        console.error('Failed to save Boss Raid EXP:', e);
      }
    },
    [appUser]
  );

  const handleResetRaid = (startBossIdx: number = 0) => {
    sfx.click();
    const targetBoss = BOSSES[startBossIdx] || BOSSES[0];
    setCurrentBossIndex(startBossIdx);
    setBossHp(targetBoss.maxHp);
    setQuestions(formatBossQuestions(targetBoss.questions));
    setCurrentQ(0);
    setPlayerHp(PLAYER_MAX_HP);
    setStreak(0);
    setDefeatedInRun([]);
    setTotalAwardedExp(0);
    setAwardedBiomass(0);
    setDamageText(null);
    hasAwardedRef.current = false;
    setBattleState('idle');
  };

  const question = questions[currentQ] || questions[questions.length - 1];

  const handleAnswer = (choice: string) => {
    if (battleState !== 'idle') return;

    const isCorrect = choice === question.answer;

    if (isCorrect) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      const isCrit = nextStreak >= 3;
      const finalDamage = isCrit ? Math.round(question.damage * 1.5) : question.damage;

      setBattleState('attacking');
      sfx.attack();
      setDamageText({ value: finalDamage, type: 'boss', isCrit });

      setTimeout(() => {
        const newBossHp = Math.max(0, bossHp - finalDamage);
        setBossHp(newBossHp);
        setDamageText(null);

        if (newBossHp <= 0) {
          const nextDefeated = defeatedInRun.includes(currentBoss.name)
            ? defeatedInRun
            : [...defeatedInRun, currentBoss.name];
          setDefeatedInRun(nextDefeated);

          // Persist defeated boss badge in localStorage
          setDefeatedAllTime(prev => {
            const next = prev.includes(currentBoss.name) ? prev : [...prev, currentBoss.name];
            if (typeof window !== 'undefined') {
              localStorage.setItem('virusgo_defeated_bosses', JSON.stringify(next));
            }
            return next;
          });

          // Heal +30 HP between bosses so 10-boss rush is fair & rewarding!
          setPlayerHp(prev => Math.min(PLAYER_MAX_HP, prev + 30));

          if (currentBossIndex < BOSSES.length - 1) {
            setBattleState('transitioning');
            sfx.correct();
            setTimeout(() => {
              const nextBoss = BOSSES[currentBossIndex + 1];
              setCurrentBossIndex(prev => prev + 1);
              setBossHp(nextBoss.maxHp);
              setQuestions(formatBossQuestions(nextBoss.questions));
              setCurrentQ(0);
              setBattleState('idle');
            }, 2200);
          } else {
            sfx.correct();
            finishRaid('victory', nextDefeated);
          }
        } else {
          setBattleState('idle');
          setCurrentQ(prev => (prev + 1) % questions.length);
        }
      }, 900);
    } else {
      setStreak(0);
      setBattleState('damaged');
      sfx.damage();
      setDamageText({ value: 20, type: 'player' });

      setTimeout(() => {
        const nextHp = Math.max(0, playerHp - 20);
        setPlayerHp(nextHp);
        setDamageText(null);

        if (nextHp <= 0) {
          sfx.wrong();
          finishRaid('defeat', defeatedInRun);
        } else {
          setBattleState('idle');
        }
      }, 900);
    }
  };

  const HealthBar = ({ hp, maxHp, color, label, isRight = false }: any) => {
    const percentage = (hp / maxHp) * 100;
    return (
      <div className={`w-full max-w-[200px] ${isRight ? 'text-right' : 'text-left'}`}>
        <div className="flex justify-between text-xs md:text-sm font-bold mb-1 px-1 text-slate-300 tracking-wider">
          <span className="uppercase">{label}</span>
          <span className="font-mono">{hp}/{maxHp}</span>
        </div>
        <div className="h-4 bg-slate-900 rounded-full overflow-hidden border border-slate-700 relative">
          <motion.div 
            className={`absolute top-0 bottom-0 left-0 ${color}`}
            initial={{ width: '100%' }}
            animate={{ width: `${percentage}%` }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          />
        </div>
      </div>
    );
  };

  if (battleState === 'victory' || battleState === 'defeat' || battleState === 'transitioning') {
    const isVictory = battleState === 'victory';
    const isTransitioning = battleState === 'transitioning';
    return (
      <div className="max-w-2xl mx-auto text-center space-y-6 py-20 px-2">
        <motion.div 
          initial={{ scale: 0, rotate: -180 }} 
          animate={{ scale: 1, rotate: 0 }} 
          className={`w-32 h-32 mx-auto rounded-full flex items-center justify-center mb-8 border ${isVictory ? 'bg-secondary/20 text-secondary border-secondary shadow-[0_0_30px_rgba(16,185,129,0.3)]' : isTransitioning ? 'bg-orange-500/20 text-orange-500 border-orange-500 shadow-[0_0_30px_rgba(249,115,22,0.3)]' : 'bg-danger/20 text-danger border-danger shadow-[0_0_30px_rgba(239,68,68,0.3)]'}`}
        >
          {isVictory ? <Sword className="w-16 h-16" /> : isTransitioning ? <Shield className="w-16 h-16 animate-pulse" /> : <Heart className="w-16 h-16 line-through opacity-50" />}
        </motion.div>
        <h1 className={`text-4xl font-black uppercase ${isVictory ? 'text-glow-accent text-secondary' : isTransitioning ? 'text-glow text-orange-500 animate-pulse' : 'text-danger'}`}>
          {isVictory ? 'MISSION COMPLETED!' : isTransitioning ? 'WARNING: NEW THREAT DETECTED' : 'ภารกิจล้มเหลว...'}
        </h1>

        {/* 3D Showcase in Victory or Transitioning */}
        {isVictory ? (
          <div className="w-48 h-48 mx-auto my-2 relative bg-slate-950/80 rounded-2xl border border-emerald-500/30 shadow-2xl p-2 overflow-hidden">
            <PlayerSentinel3D isAttacking={false} isDamaged={false} className="w-full h-full" />
            <div className="absolute bottom-1.5 inset-x-0 text-center pointer-events-none">
              <span className="text-[9px] font-mono text-emerald-300 bg-slate-900/90 px-2 py-0.5 rounded-full border border-emerald-700">
                IMMUNE DEFENSE VICTORIOUS
              </span>
            </div>
          </div>
        ) : isTransitioning ? (
          <div className="w-48 h-48 mx-auto my-2 relative bg-slate-950/80 rounded-2xl border border-red-500/40 shadow-2xl p-2 overflow-hidden">
            <VirusViewer3D 
              type={(BOSSES[currentBossIndex + 1]?.virusType as any) || 'corona'} 
              color="#ef4444" 
              interactive={false} 
              className="w-full h-full"
            />
            <div className="absolute bottom-1.5 inset-x-0 text-center pointer-events-none">
              <span className="text-[9px] font-mono text-red-300 bg-red-950/90 px-2 py-0.5 rounded-full border border-red-700 animate-pulse font-bold">
                TARGET: {BOSSES[currentBossIndex + 1]?.name}
              </span>
            </div>
          </div>
        ) : null}
        <p className="text-lg sm:text-xl text-slate-300 font-mono">
          {isVictory
            ? `กำจัดบอสสำเร็จ ${defeatedInRun.length} ตัว!`
            : isTransitioning
              ? `กำจัด ${BOSSES[currentBossIndex]?.name || 'บอส'} สำเร็จ! (+30 HP ฟื้นฟู) เตรียมรับมือบอสตัวถัดไป...`
              : defeatedInRun.length > 0
                ? `พ่ายแพ้หลังกำจัดบอสได้ ${defeatedInRun.length} ตัว`
                : 'ระบบภูมิคุ้มกันของคุณถูกทำลาย (สามารถกดลองใหม่ได้เสมอ)'}
        </p>

        {!isTransitioning && (totalAwardedExp > 0 || awardedBiomass > 0) && (
          <div className="flex flex-wrap items-center justify-center gap-3 font-mono">
            <span className="px-4 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-black text-base">
              +{totalAwardedExp} EXP
            </span>
            {awardedBiomass > 0 && (
              <span className="px-4 py-1.5 rounded-xl bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 font-black text-base">
                🧬 +{awardedBiomass} Empire Biomass
              </span>
            )}
          </div>
        )}

        {dailyInfo && !isTransitioning && (
          <div className="inline-block px-4 py-2 rounded-xl bg-slate-900/60 border border-slate-800 text-xs font-mono text-slate-300">
            โควตาบอสประจำวัน: <span className="font-bold text-amber-400">{dailyInfo.earnedToday}</span> / {dailyInfo.cap} EXP • ปราบแล้วรวม {defeatedAllTime.length}/{BOSSES.length} บอส
          </div>
        )}
        {!isTransitioning && (
          <div className="flex justify-center gap-4 pt-6">
            <Button onClick={() => handleResetRaid(0)} size="lg" className="font-bold uppercase tracking-widest cursor-pointer">
              <RotateCcw className="w-4 h-4 mr-2" /> {isVictory ? 'เล่นอีกครั้ง' : 'พยายามใหม่'}
            </Button>
            <Link href="/student/play">
              <Button variant="secondary" size="lg" className="font-bold uppercase tracking-widest">กลับสู่ฐาน</Button>
            </Link>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-24 pt-4 px-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/student/play" onClick={() => sfx.click()}>
            <Button variant="ghost" size="icon" className="rounded-full hover:bg-white/10">
              <ArrowLeft className="w-5 h-5 text-white" />
            </Button>
          </Link>
          <div>
            <div className="font-bold text-danger text-glow flex items-center gap-2">
              <Swords className="w-5 h-5 animate-pulse" /> BOSS RAID: {currentBoss.name}
            </div>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs text-slate-400 font-mono">
                บอสตัวที่ {currentBossIndex + 1}/{BOSSES.length}
              </span>
              <select
                value={currentBossIndex}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  const b = BOSSES[idx];
                  setCurrentBossIndex(idx);
                  setBossHp(b.maxHp);
                  setQuestions(formatBossQuestions(b.questions));
                  setCurrentQ(0);
                  setPlayerHp(PLAYER_MAX_HP);
                  setBattleState('idle');
                  setDamageText(null);
                }}
                className="bg-slate-900 border border-red-500/40 text-red-300 text-xs rounded-lg px-2 py-0.5 outline-none focus:border-red-400"
              >
                {BOSSES.map((b, i) => (
                  <option key={`${b.name}-${i}`} value={i} className="bg-slate-900 text-white">
                    {defeatedAllTime.includes(b.name) ? '✅ ' : ''}บอสที่ {i + 1}: {b.name}
                  </option>
                ))}
              </select>
              {defeatedInRun.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    finishRaid('victory', defeatedInRun);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-mono font-bold flex items-center gap-1 cursor-pointer"
                >
                  <LogOut className="w-3 h-3" /> รับรางวัล ({defeatedInRun.length} บอส)
                </button>
              )}
              {streak >= 2 && (
                <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-mono font-black flex items-center gap-1">
                  <Flame className="w-3 h-3" /> {streak}x {streak >= 3 ? '(CRIT 1.5x!)' : ''}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {/* 3D vs 2D Mode Switch */}
          <div className="flex items-center gap-1 bg-slate-900 border border-slate-700/60 p-0.5 rounded-lg">
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setArenaViewMode('3d');
              }}
              className={`px-2 py-0.5 rounded font-bold transition-all text-xs flex items-center gap-1 ${
                arenaViewMode === '3d'
                  ? 'bg-red-500 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Box className="w-3 h-3" />
              <span>3D Arena</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setArenaViewMode('2d');
              }}
              className={`px-2 py-0.5 rounded font-bold transition-all text-xs flex items-center gap-1 ${
                arenaViewMode === '2d'
                  ? 'bg-red-500 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Eye className="w-3 h-3" />
              <span>2D Retro</span>
            </button>
          </div>

          {dailyInfo && (
            <div className={`text-xs px-2.5 py-1 rounded-full border ${dailyInfo.isCapped ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' : 'bg-red-500/10 border-red-500/30 text-red-400'}`}>
              โควตาวันนี้: {dailyInfo.earnedToday}/{dailyInfo.cap} EXP {dailyInfo.isCapped && '(ฝึกฝน)'}
            </div>
          )}
          <div className="font-black text-danger text-xl">Lvl MAX</div>
        </div>
      </div>

      {/* Battle Arena */}
      <Card className="p-4 md:p-6 glass-danger relative overflow-hidden min-h-[400px] md:min-h-[440px] flex items-center justify-between bg-black/75 border-danger/40 rounded-3xl shadow-2xl">
        <div className="scanlines" />
        
        {/* Real-time battle scanline beam */}
        <motion.div 
          className="absolute left-4 right-4 h-0.5 bg-gradient-to-r from-emerald-500 via-yellow-400 to-red-500 shadow-[0_0_12px_rgba(239,68,68,0.8)] z-20 pointer-events-none"
          animate={{ top: ['8%', '92%', '8%'] }}
          transition={{ duration: 3.8, repeat: Infinity, ease: "linear" }}
        />

        {/* Player Sprite / 3D Sentinel */}
        <div className="flex flex-col items-center relative z-10 w-1/3">
          <HealthBar hp={playerHp} maxHp={PLAYER_MAX_HP} color="bg-secondary shadow-[0_0_10px_rgba(16,185,129,0.8)]" label="Player" />
          
          {arenaViewMode === '3d' ? (
            <motion.div 
              className="w-32 h-32 sm:w-40 sm:h-40 md:w-52 md:h-52 mt-2 relative flex items-center justify-center"
              animate={{ 
                x: battleState === 'attacking' ? [0, 50, 0] : 0,
                scale: battleState === 'attacking' ? [1, 1.15, 1] : 1,
                filter: battleState === 'damaged' ? ['brightness(1)', 'brightness(2.5) drop-shadow(0 0 25px red)', 'brightness(1)'] : 'brightness(1)'
              }}
              transition={{ duration: 0.5 }}
            >
              <PlayerSentinel3D 
                isAttacking={battleState === 'attacking'} 
                isDamaged={battleState === 'damaged'} 
                className="w-full h-full"
              />
            </motion.div>
          ) : (
            <motion.div 
              className="w-20 h-20 md:w-28 md:h-28 bg-gradient-to-br from-secondary to-green-900 border-2 border-secondary rounded-xl mt-6 flex items-center justify-center shadow-[0_0_20px_rgba(16,185,129,0.5)]"
              animate={{ 
                x: battleState === 'attacking' ? [0, 80, 0] : 0,
                opacity: battleState === 'damaged' ? [1, 0, 1, 0, 1] : 1,
                scale: battleState === 'attacking' ? [1, 1.2, 1] : 1,
                filter: battleState === 'damaged' ? ['brightness(1)', 'brightness(3) drop-shadow(0 0 20px red)', 'brightness(1)'] : 'brightness(1)'
              }}
              transition={{ duration: 0.5 }}
            >
              <Shield className="w-10 h-10 md:w-12 md:h-12 text-white" />
            </motion.div>
          )}

          <div className="text-[10px] md:text-xs font-mono font-bold tracking-wider text-emerald-400 mt-2 text-center uppercase bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-500/30">
            IMMUNE SENTINEL
          </div>

          {damageText?.type === 'player' && (
            <motion.div 
              initial={{ opacity: 1, y: -20, scale: 1.5 }}
              animate={{ opacity: 0, y: -60 }}
              className="absolute font-black text-3xl md:text-4xl text-danger mt-12 drop-shadow-md text-glow z-30"
            >
              -{damageText.value}{damageText.isCrit ? ' CRIT!' : ''}
            </motion.div>
          )}
        </div>

        {/* Center VS Clash Energy */}
        <div className="flex flex-col items-center justify-center px-2 z-10">
          <div className="text-3xl md:text-5xl font-black text-danger italic opacity-40 animate-pulse text-glow">VS</div>
          {battleState === 'attacking' && (
            <motion.div 
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              exit={{ opacity: 0 }}
              className="h-1 bg-gradient-to-r from-emerald-400 via-cyan-400 to-red-500 w-20 md:w-36 shadow-[0_0_15px_rgba(6,182,212,1)] my-1"
            />
          )}
        </div>

        {/* Boss Sprite / 3D Virion */}
        <div className="flex flex-col items-center relative z-10 w-1/3">
          <HealthBar 
            hp={bossHp} 
            maxHp={currentBoss.maxHp} 
            color={bossHp <= currentBoss.maxHp * 0.3 ? "bg-red-600 shadow-[0_0_15px_rgba(239,68,68,1)] animate-pulse" : "bg-danger shadow-[0_0_10px_rgba(239,68,68,0.8)]"} 
            label="Boss" 
            isRight 
          />

          {arenaViewMode === '3d' ? (
            <motion.div 
              className="w-36 h-36 sm:w-44 sm:h-44 md:w-56 md:h-56 mt-1 relative flex items-center justify-center"
              animate={{ 
                y: battleState === 'idle' ? [0, -8, 0] : 0,
                scale: battleState === 'attacking' ? [1, 0.9, 1.05, 1] : bossHp <= currentBoss.maxHp * 0.3 ? [1, 1.06, 1] : 1,
                filter: battleState === 'attacking' ? ['brightness(1)', 'brightness(3) drop-shadow(0 0 25px white)', 'brightness(1)'] : 'brightness(1)'
              }}
              transition={{ 
                duration: battleState === 'idle' ? 3 : 0.5, 
                repeat: battleState === 'idle' ? Infinity : bossHp <= currentBoss.maxHp * 0.3 ? Infinity : 0, 
                ease: "easeInOut" 
              }}
            >
              <VirusViewer3D 
                type={currentBoss.virusType as any} 
                color={bossHp <= currentBoss.maxHp * 0.3 ? '#ef4444' : (currentBoss.glow || '#ef4444')} 
                isSick={battleState === 'attacking'} 
                interactive={true} 
                className="w-full h-full"
              />
            </motion.div>
          ) : (
            <motion.div 
              className="mt-2 flex items-center justify-center"
              animate={{ 
                y: battleState === 'idle' ? [0, -10, 0] : 0,
                opacity: battleState === 'attacking' ? [1, 0, 1, 0, 1] : 1,
                scale: battleState === 'attacking' ? [1, 0.9, 1] : 1,
                filter: battleState === 'attacking' ? ['brightness(1)', 'brightness(3) drop-shadow(0 0 20px white)', 'brightness(1)'] : 'brightness(1)'
              }}
              transition={{ duration: battleState === 'idle' ? 3 : 0.5, repeat: battleState === 'idle' ? Infinity : 0, ease: "easeInOut" }}
            >
              <SVGVirus type={currentBoss.virusType as any} className="w-28 h-28 md:w-36 md:h-36 text-danger" glowColor={currentBoss.glow} />
            </motion.div>
          )}
          
          <div className="flex flex-col items-center mt-1">
            <span className="text-danger font-mono text-[11px] md:text-sm tracking-widest uppercase font-bold text-center">
              {currentBoss.name}
            </span>
            <span className={`text-[9px] font-mono font-bold tracking-wider px-2 py-0.5 rounded-full border mt-0.5 ${
              bossHp <= currentBoss.maxHp * 0.3 
                ? 'bg-rose-950/80 border-rose-500 text-rose-300 animate-pulse' 
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}>
              {bossHp <= currentBoss.maxHp * 0.3 ? '⚠️ ENRAGED PHASE' : 'PHASE 1 (3D VIRION)'}
            </span>
          </div>

          {damageText?.type === 'boss' && (
            <motion.div 
              initial={{ opacity: 1, y: -20, scale: 1.5 }}
              animate={{ opacity: 0, y: -60 }}
              className="absolute font-black text-3xl md:text-4xl text-amber-300 mt-12 drop-shadow-md text-glow z-30"
            >
              -{damageText.value}{damageText.isCrit ? ' CRIT!' : ''}
            </motion.div>
          )}
        </div>
      </Card>

      {/* Question Panel */}
      <Card className="p-6 md:p-8 glass border-slate-800">
        {(currentBoss as any).chapterTitle && (
          <div className="mb-3">
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-danger/20 text-red-300 border border-danger/40">
              บทที่ {(currentBoss as any).chapter}: {(currentBoss as any).chapterTitle}
            </span>
          </div>
        )}
        <h2 className="text-xl md:text-2xl font-bold text-white mb-6 leading-relaxed">
          {question.q}
        </h2>
        <div className="grid grid-cols-1 gap-4">
          {question.choices.map((choice: string) => (
            <Button
              key={choice}
              variant="ghost"
              className="border-2 border-slate-800 text-slate-300 hover:border-primary/50 hover:bg-primary/10 text-left justify-start py-4 h-auto whitespace-normal font-bold"
              onClick={() => {
                sfx.click();
                handleAnswer(choice);
              }}
              disabled={battleState !== 'idle'}
            >
              {choice}
            </Button>
          ))}
        </div>
      </Card>
    </div>
  );
}
