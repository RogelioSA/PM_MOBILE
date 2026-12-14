import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService } from 'primeng/api';
import { Menu } from '../menu/menu';
import { Api } from '../services/api';
import { EditarPersonal } from '../editarPersonal/editarPersonal';
import type { PersonalNisira } from '../editarPersonal/editarPersonal';

@Component({
  selector: 'app-personal',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    ButtonModule,
    InputTextModule,
    ToastModule,
    TooltipModule,
    Menu,
    EditarPersonal
  ],
  templateUrl: './personal.html',
  styleUrls: ['./personal.css'],
  providers: [MessageService]
})
export class Personal implements OnInit {
  personal: PersonalNisira[] = [];
  cargando = false;
  totalRegistros = 0;

  filtroDni = '';
  filtroNombres = '';
  filtroApellidos = '';
  pagina = 1;
  tamanio = 20;

  personalSeleccionado: PersonalNisira | null = null;

  constructor(
    private messageService: MessageService,
    private apiService: Api,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this.cargarPersonal();
  }

  cargarPersonal() {
    this.cargando = true;
    this.cdr.markForCheck();
    this.apiService.listarPersonal(
      this.filtroDni, this.filtroNombres, this.filtroApellidos,
      this.pagina, this.tamanio
    ).subscribe({
      next: (response) => {
        this.cargando = false;
        if (response?.success && response?.data) {
          this.personal = response.data;
          this.totalRegistros = response.data[0]?.total_Registros ?? response.data.length;
        } else {
          this.personal = [];
          this.totalRegistros = 0;
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.cargando = false;
        this.messageService.add({
          severity: 'error', summary: 'Error',
          detail: 'No se pudo cargar el listado de personal', life: 3000
        });
        this.cdr.markForCheck();
      }
    });
  }

  aplicarFiltros() { this.pagina = 1; this.cargarPersonal(); }

  limpiarFiltros() {
    this.filtroDni = '';
    this.filtroNombres = '';
    this.filtroApellidos = '';
    this.pagina = 1;
    this.cargarPersonal();
  }

  onPage(event: any) {
    this.pagina = Math.floor(event.first / event.rows) + 1;
    this.tamanio = event.rows;
    this.cargarPersonal();
  }

  abrirEditar(item: PersonalNisira): void {
    this.personalSeleccionado = item;
    window.scrollTo(0, 0);
  }

  cerrarEdicion(): void {
    this.personalSeleccionado = null;
  }

  confirmarEdicion(): void {
    this.cerrarEdicion();
    this.cargarPersonal();
    this.messageService.add({
      severity: 'success', summary: 'Guardado',
      detail: 'Los datos del personal fueron actualizados', life: 3000
    });
  }

  getNombreCompleto(item: PersonalNisira): string {
    return `${item.nombres ?? ''} ${item.apellido_Paterno ?? ''} ${item.apellido_Materno ?? ''}`.trim();
  }

  // ── Generar ficha PDF ─────────────────────────────────────────────────────
  async generarFicha(item: PersonalNisira) {
    const pdfBytes = await fetch('ficha-personal.pdf').then(r => r.arrayBuffer());
    const pdfDoc = await PDFDocument.load(pdfBytes);
    const page = pdfDoc.getPages()[0];
    const { height } = page.getSize();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const fs = 8;
    const black = rgb(0, 0, 0);

    const y = (pdfY: number) => height - pdfY;
    const draw = (text: string, x: number, pdfY: number, bold = false) => {
      const t = (text ?? '').trim();
      if (!t) return;
      page.drawText(t, { x, y: y(pdfY), size: fs, font: bold ? fontBold : font, color: black });
    };

    draw(item.apellido_Paterno,  56, 190);
    draw(item.apellido_Materno, 193, 190);
    draw(item.nombres,          337, 190);
    draw(item.dni,                                        56, 212);
    draw(item.fecha_Nacimiento,                          193, 212);
    draw(item.sexo === 'M' ? 'Masculino' : 'Femenino',  337, 212);
    draw(item.talla_Polo,     163, 255);
    draw(item.talla_Pantalon, 237, 255);
    draw(item.talla_Zapato,   437, 255);
    draw(item.direccion_Via,                         56, 300);
    draw(item.numero !== '0' ? item.numero : '',    193, 300);
    draw(item.interior,                             303, 300);
    draw(item.zona,                                 398, 300);
    draw(item.referencia, 150, 344);
    draw(item.telefono1,   56, 388);
    draw(item.celular,    248, 388);
    draw(item.email,      383, 388);

    const estadoCivil = item.estado_Civil?.trim().toUpperCase() ?? '';
    const checkEstado: Record<string, number> = {
      'SOLTERO': 99, 'SOLTERA': 99,
      'CONCUBINO': 213, 'CONCUBINA': 213,
      'CASADO': 278, 'CASADA': 278,
      'DIVORCIADO': 372, 'DIVORCIADA': 372,
      'VIUDO': 448, 'VIUDA': 448,
    };
    for (const [key, xCheck] of Object.entries(checkEstado)) {
      if (estadoCivil.includes(key)) { draw('X', xCheck, 416, true); break; }
    }

    const grado = item.grado_Instruccion?.trim().toUpperCase() ?? '';
    const checkGrado1: Record<string, number> = {
      'SECUNDARIA COMPLETA': 139,
      'TECNICO COMPLETO': 273, 'TÉCNICO COMPLETO': 273,
      'UNIVERSITARIO COMPLETO': 393,
      'TITULADO': 492,
    };
    const checkGrado2: Record<string, number> = {
      'SECUNDARIA INCOMPLETA': 148, 'SECUNDARIA IMCOMPLETA': 148,
      'TECNICO INCOMPLETO': 278, 'TÉCNICO INCOMPLETO': 278,
      'UNIVERSITARIO INCOMPLETO': 403, 'UNIVERSITARIO IMCOMPLETO': 403,
      'MAGISTER': 490,
    };
    let checkFila2 = false;
    for (const [key, xCheck] of Object.entries(checkGrado2)) {
      if (grado.includes(key)) { draw('X', xCheck, 460, true); checkFila2 = true; break; }
    }
    if (!checkFila2) {
      for (const [key, xCheck] of Object.entries(checkGrado1)) {
        if (grado.includes(key)) { draw('X', xCheck, 446, true); break; }
      }
    }

    draw(item.grupo_Sanguineo, 56,  614);
    draw(item.alergias,       260,  614);
    draw(item.medicinas,      386,  614);
    draw(item.cuenta_Sueldo, 140, 627);
    draw(item.banco_Sueldo,  359, 627);
    draw(item.cuenta_Cts,    178, 641);

    const filled = await pdfDoc.save();
    const blob = new Blob([filled.buffer as ArrayBuffer], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ficha_${item.apellido_Paterno}_${item.nombres}.pdf`.replace(/\s+/g, '_');
    a.click();
    URL.revokeObjectURL(url);
  }
}
