import { Component, computed, DestroyRef, ElementRef, inject, input, OnDestroy, OnInit, output, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService } from 'primeng/api';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, of, Subscription } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { Router } from '@angular/router';
import { Menu } from '../menu/menu';
import { Api } from '../services/api';
import { Master } from '../services/master';
import * as L from 'leaflet';

export interface PersonalNisira {
  codigo: string;
  nombres: string;
  apellido_Paterno: string;
  apellido_Materno: string;
  dni: string;
  fecha_Nacimiento: string;
  sexo: string;
  talla_Polo: string;
  talla_Pantalon: string;
  talla_Zapato: string;
  direccion_Via: string;
  direccion_Via2: string;
  idUbigeo: string;
  numero: string;
  interior: string;
  manzana: string;
  lote: string;
  block: string;
  etapa: string;
  kilometro: string;
  zona: string;
  referencia: string;
  telefono1: string;
  telefono2: string;
  celular: string;
  email: string;
  estado_Civil: string;
  grado_Instruccion: string;
  nro_Hijos: string;
  grupo_Sanguineo: string;
  alergias: string;
  medicinas: string;
  cuenta_Sueldo: string;
  banco_Sueldo: string;
  cuenta_Cts: string;
  banco_Cts: string;
  total_Registros: number;
  fila: number;
}

interface EditarPersonalRequest {
  Nombres: string;
  A_Paterno: string;
  A_Materno: string;
  NroDocumento: string;
  Fecha_Nacimiento: string | null;
  Sexo: string;
  Telefono: string;
  Telefono2: string;
  Celular: string;
  Email: string;
  Descripcion_Via: string;
  Descripcion_Via2: string;
  IdUbigeo: string;
  Direccion_Numero: number | null;
  Direccion_Interior: string;
  Direccion_Manzana: string;
  Direccion_Lote: string;
  Direccion_Block: string;
  Direccion_Etapa: string;
  Direccion_Kilometro: string;
  Descripcion_Zona: string;
  Direccion_Referencia: string;
  Estado_Civil: string;
  Grado_Instruccion: string;
  Nro_Hijos: string;
  IdBanco: string;
  Cuenta_Cts: string;
}

interface Beneficiario {
  item: string;
  tipoDocumento: string;
  dni: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  fechaNacimiento: string;
  sexo: string;
  buscando: boolean;
  guardando: boolean;
  guardado: boolean;
  editando: boolean;
  error: string;
}

interface BeneficiarioRequest {
  item: string;
  a_Paterno: string;
  a_Materno: string;
  nombres: string;
  nroDocumento: string;
  fechaNacimiento: string | null;
  situacion: string;
  idDocIdentidad: string;
  idVinculo: string;
}

interface ArchivoPersonal {
  nombre: string;
  url: string;
  esImagen: boolean;
}

interface Contacto {
  nombre: string;
  telefono: string;
  parentesco: string;
}

interface VariablePersonal {
  idcodigogeneral: string;
  idvariable: string;
  valor: string;
}

@Component({
  selector: 'app-editar-personal',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
    SelectModule,
    ToastModule,
    TooltipModule,
    Menu
  ],
  templateUrl: './editarPersonal.html',
  styleUrls: ['./editarPersonal.css'],
  providers: [MessageService]
})
export class EditarPersonal implements OnInit, OnDestroy {
  readonly empleado = input<PersonalNisira>();
  readonly cerrado = output<void>();
  readonly guardado = output<void>();

  get edicionDesdeListado(): boolean {
    return this.empleado() !== undefined;
  }

  private readonly destroyRef = inject(DestroyRef);
  private readonly contenedorMapa = viewChild<ElementRef<HTMLDivElement>>('contenedorMapa');
  private readonly ubigeoFallback = '040101';
  private readonly coordenadaReferenciaDefault: [number, number] = [-16.3985482, -71.5374206];
  private readonly limitesPeru = {
    latMin: -18.6,
    latMax: 0.1,
    lonMin: -81.4,
    lonMax: -68.4
  };
  cargandoPagina = false;
  sinAcceso = false;
  cargando = false;

  personalSeleccionado: PersonalNisira | null = null;
  form: EditarPersonalRequest = this.formularioVacio();

  // ── Catálogos ────────────────────────────────────────────────────────────
  sexos: any[] = [
    { label: 'Masculino', value: 'M' },
    { label: 'Femenino',  value: 'F' }
  ];

  estadosCiviles: any[] = [
    { label: 'CASADO',      value: 'CA' },
    { label: 'CONVIVIENTE', value: 'CO' },
    { label: 'DIVORCIADO',  value: 'DI' },
    { label: 'SOLTERO',     value: 'SO' },
    { label: 'VIUDO',       value: 'VI' },
  ];

  nivelesEstudio: any[] = [
    { label: 'SIN EDUCACIÓN FORMAL',                                          value: '001' },
    { label: 'EDUCACIÓN ESPECIAL INCOMPLETA',                                 value: '002' },
    { label: 'EDUCACIÓN ESPECIAL COMPLETA',                                   value: '003' },
    { label: 'EDUCACIÓN PRIMARIA INCOMPLETA',                                 value: '004' },
    { label: 'EDUCACIÓN PRIMARIA COMPLETA',                                   value: '005' },
    { label: 'EDUCACIÓN SECUNDARIA INCOMPLETA',                               value: '006' },
    { label: 'EDUCACIÓN SECUNDARIA COMPLETA',                                 value: '007' },
    { label: 'EDUCACIÓN TÉCNICA INCOMPLETA',                                  value: '008' },
    { label: 'EDUCACIÓN TÉCNICA COMPLETA',                                    value: '009' },
    { label: 'EDUCACIÓN SUPERIOR (INSTITUTO SUPERIOR, ETC) INCOMPLETA',       value: '010' },
    { label: 'EDUCACIÓN SUPERIOR (INSTITUTO SUPERIOR, ETC) COMPLETA',         value: '011' },
    { label: 'EDUCACIÓN UNIVERSITARIA INCOMPLETA',                            value: '012' },
    { label: 'EDUCACIÓN UNIVERSITARIA COMPLETA',                              value: '013' },
    { label: 'GRADO DE BACHILLER',                                            value: '014' },
    { label: 'TITULADO',                                                      value: '015' },
    { label: 'ESTUDIOS DE MAESTRÍA INCOMPLETA',                               value: '016' },
    { label: 'ESTUDIOS DE MAESTRÍA COMPLETA',                                 value: '017' },
    { label: 'GRADO DE MAESTRÍA',                                             value: '018' },
    { label: 'ESTUDIOS DE DOCTORADO INCOMPLETO',                              value: '019' },
    { label: 'ESTUDIOS DE DOCTORADO COMPLETO',                                value: '020' },
    { label: 'GRADO DE DOCTOR',                                               value: '021' },
    { label: 'OTROS',                                                         value: '022' },
  ];

  bancos: any[] = [];

  // ── Catálogos de tallas ───────────────────────────────────────────────────
  tallasCamisa: any[] = [
    { label: 'XS',  value: 'XS'  },
    { label: 'S',   value: 'S'   },
    { label: 'M',   value: 'M'   },
    { label: 'L',   value: 'L'   },
    { label: 'XL',  value: 'XL'  },
    { label: 'XXL', value: 'XXL' },
    { label: '3XL', value: '3XL' },
  ];

  tallasPolo: any[] = [
    { label: 'XS',  value: 'XS'  },
    { label: 'S',   value: 'S'   },
    { label: 'M',   value: 'M'   },
    { label: 'L',   value: 'L'   },
    { label: 'XL',  value: 'XL'  },
    { label: 'XXL', value: 'XXL' },
    { label: '3XL', value: '3XL' },
  ];

  tallasMameluco: any[] = [
    { label: 'XS',  value: 'XS'  },
    { label: 'S',   value: 'S'   },
    { label: 'M',   value: 'M'   },
    { label: 'L',   value: 'L'   },
    { label: 'XL',  value: 'XL'  },
    { label: 'XXL', value: 'XXL' },
    { label: '3XL', value: '3XL' },
  ];

  // ── Variables de tallas (código 023–027) ──────────────────────────────────
  varTallaCamisa   = '';   // 023
  varTallaPolo     = '';   // 024
  varTallaPantalon = '';   // 025
  varTallaMameluco = '';   // 026
  varTallaZapatos  = '';   // 027

  // ── Foto del empleado ─────────────────────────────────────────────────────
  readonly fotoEmpleado = computed(() =>
    this.archivos().find(archivo => this.esFotoPerfil(archivo.nombre))?.url ?? null
  );
  readonly subiendoFoto = signal(false);

  // ── Ubigeo ────────────────────────────────────────────────────────────────
  departamentos: any[] = [];
  provincias: any[] = [];
  // distritos ya no se usa — el select de distrito usa `ubigeos` directamente
  ubigeos: any[] = [];
  ubigeoSeleccionado = '';   // se mantiene por compatibilidad con el mapa
  depSeleccionado = '';
  provSeleccionada = '';
  distSeleccionado = '';     // idubigeo completo (ej: '040129'), vinculado al select de distrito
  cargandoDep = false;
  cargandoProv = false;
  cargandoUbigeos = false;

  // ── Variables médicas ─────────────────────────────────────────────────────
  varGrupoSanguineo = '';
  varAlergias = '';
  varMedicinas = '';
  cargandoVariables = false;
  private variablesCargadas = false;

  // ── Contactos de emergencia ───────────────────────────────────────────────
  contacto1: Contacto = { nombre: '', telefono: '', parentesco: '' };
  contacto2: Contacto = { nombre: '', telefono: '', parentesco: '' };

  // ── Beneficiarios ────────────────────────────────────────────────────────
  tiposDocumentoBeneficiario = [
    { label: 'DNI', value: '01' },
    { label: 'Carné de extranjería', value: '04' }
  ];
  beneficiarios: Beneficiario[] = [];
  nuevoBeneficiarioDocumento = '';
  nuevoBeneficiarioTipoDocumento = '01';
  cargandoBeneficiarios = false;

  // ── Galería ──────────────────────────────────────────────────────────────
  readonly archivos = signal<ArchivoPersonal[]>([]);
  readonly cargandoArchivos = signal(false);
  readonly errorArchivos = signal(false);
  readonly subiendoArchivo = signal(false);
  private consultaArchivos?: Subscription;
  imagenVistaPrevia: string | null = null;
  referenciaTexto = '';
  referenciaLatitud: number | null = null;
  referenciaLongitud: number | null = null;
  cargandoMapaReferencia = false;
  mapaReferenciaPreparado = false;
  errorMapaReferencia = '';

  private mapaReferencia: L.Map | null = null;
  private markerReferencia: L.Marker | null = null;
  private referenciaTimeout: ReturnType<typeof setTimeout> | null = null;
  private readonly iconoMapa = L.icon({
    iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
    iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
    shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
  });

  constructor(
    private messageService: MessageService,
    private apiService: Api,
    private masterService: Master,
    private router: Router
  ) {}

  ngOnInit() {
    const empleado = this.empleado();
    if (empleado) {
      this.abrirEditar(empleado);
    } else {
      const usuario = this.getCookie('usuario');
      if (usuario) {
        this.cargarPersonalPorDocumento(usuario);
      } else {
        this.sinAcceso = true;
      }
    }
    this.cargarBancos();
    this.cargarUbigeos();
    this.cargarDepartamentos();
  }

  ngOnDestroy(): void {
    if (this.referenciaTimeout) {
      clearTimeout(this.referenciaTimeout);
    }
    if (this.mapaReferencia) {
      this.mapaReferencia.remove();
      this.mapaReferencia = null;
    }
  }

  // ── Cookie ────────────────────────────────────────────────────────────────
  private getCookie(name: string): string {
    const value = `; ${document.cookie}`;
    const parts = value.split(`; ${name}=`);
    if (parts.length === 2) return parts.pop()?.split(';').shift() ?? '';
    return '';
  }

  // ── Carga inicial ─────────────────────────────────────────────────────────
  cargarPersonalPorDocumento(documento: string) {
    this.cargandoPagina = true;
    this.apiService.listarPersonal(documento, '', '', 1, 1).subscribe({
      next: (response) => {
        this.cargandoPagina = false;
        if (response?.success && response?.data?.length > 0) {
          this.abrirEditar(response.data[0]);
        } else {
          this.personalSeleccionado = null;
        }
      },
      error: () => {
        this.cargandoPagina = false;
        this.messageService.add({
          severity: 'error', summary: 'Error',
          detail: 'No se pudo cargar los datos del personal', life: 3000
        });
      }
    });
  }

  // ── Formulario ────────────────────────────────────────────────────────────
  formularioVacio(): EditarPersonalRequest {
    return {
      Nombres: '', A_Paterno: '', A_Materno: '', NroDocumento: '',
      Fecha_Nacimiento: null, Sexo: '', Telefono: '', Telefono2: '',
      Celular: '', Email: '',
      Descripcion_Via: '', Descripcion_Via2: '', IdUbigeo: '',
      Direccion_Numero: null, Direccion_Interior: '', Direccion_Manzana: '',
      Direccion_Lote: '', Direccion_Block: '', Direccion_Etapa: '',
      Direccion_Kilometro: '', Descripcion_Zona: '', Direccion_Referencia: '',
      Estado_Civil: '', Grado_Instruccion: '', Nro_Hijos: '',
      IdBanco: '', Cuenta_Cts: ''
    };
  }

  abrirEditar(item: PersonalNisira) {
    this.personalSeleccionado = item;
    this.beneficiarios = [];
    this.nuevoBeneficiarioDocumento = '';
    this.nuevoBeneficiarioTipoDocumento = '01';
    this.archivos.set([]);
    this.imagenVistaPrevia = null;
    this.contacto1 = { nombre: '', telefono: '', parentesco: '' };
    this.contacto2 = { nombre: '', telefono: '', parentesco: '' };
    this.varGrupoSanguineo = '';
    this.varAlergias = '';
    this.varMedicinas = '';
    this.varTallaCamisa   = '';
    this.varTallaPolo     = '';
    this.varTallaPantalon = '';
    this.varTallaMameluco = '';
    this.varTallaZapatos  = '';
    this.resetearReferenciaMapa();

    this.form = {
      Nombres: item.nombres ?? '',
      A_Paterno: item.apellido_Paterno ?? '',
      A_Materno: item.apellido_Materno ?? '',
      NroDocumento: item.dni ?? '',
      Fecha_Nacimiento: this.convertirFechaParaInput(item.fecha_Nacimiento),
      Sexo: item.sexo ?? '',
      Telefono: item.telefono1 ?? '',
      Telefono2: item.telefono2 ?? '',
      Celular: item.celular ?? '',
      Email: item.email ?? '',
      Descripcion_Via: item.direccion_Via ?? '',
      Descripcion_Via2: item.direccion_Via2 ?? '',
      IdUbigeo: item.idUbigeo ?? '',
      Direccion_Numero: item.numero && item.numero !== '0' ? parseFloat(item.numero) : null,
      Direccion_Interior: item.interior?.trim() ?? '',
      Direccion_Manzana: item.manzana?.trim() ?? '',
      Direccion_Lote: item.lote?.trim() ?? '',
      Direccion_Block: item.block?.trim() ?? '',
      Direccion_Etapa: item.etapa?.trim() ?? '',
      Direccion_Kilometro: item.kilometro?.trim() ?? '',
      Descripcion_Zona: item.zona?.trim() ?? '',
      Direccion_Referencia: item.referencia?.trim() ?? '',
      Estado_Civil: this.resolverEstadoCivil(item.estado_Civil),
      Grado_Instruccion: this.resolverGradoInstruccion(item.grado_Instruccion),
      Nro_Hijos: item.nro_Hijos ?? '',
      IdBanco: this.resolverBancoPorDescripcion(item.banco_Cts?.trim() ?? ''),
      Cuenta_Cts: item.cuenta_Cts?.trim() ?? ''
    };

    const referenciaGuardada = this.descomponerReferenciaGuardada(item.referencia?.trim() ?? '');
    this.referenciaTexto = referenciaGuardada.texto;
    this.referenciaLatitud = referenciaGuardada.latitud;
    this.referenciaLongitud = referenciaGuardada.longitud;
    this.form.Direccion_Referencia = referenciaGuardada.texto;

    // Precargar ubigeo: dep, prov y dist (usando ubigeos para el distrito)
    this.precargarUbigeo(item.idUbigeo ?? '');

    this.cargarBeneficiarios(item.codigo);
    this.cargarArchivos(item.codigo);
    this.cargarVariablesPersonal(item.dni ?? '');
    void this.configurarMapaReferenciaInicial();
  }

  private convertirFechaParaInput(fecha: string): string | null {
    if (!fecha) return null;
    const partes = fecha.split('/');
    if (partes.length !== 3) return null;
    return `${partes[2]}-${partes[1]}-${partes[0]}`;
  }

  // ── Resolvers de catálogos ────────────────────────────────────────────────
  private resolverEstadoCivil(val: string): string {
    const v = (val ?? '').trim().toUpperCase();
    if (!v) return '';
    if (['CA', 'CO', 'DI', 'SO', 'VI'].includes(v)) return v;
    if (v.includes('CASAD')) return 'CA';
    if (v.includes('CONVIV')) return 'CO';
    if (v.includes('DIVORC')) return 'DI';
    if (v.includes('SOLTER')) return 'SO';
    if (v.includes('VIUD')) return 'VI';
    return '';
  }

  onEstadoCivilChange(value: unknown) {
    this.form.Estado_Civil = typeof value === 'string' ? this.resolverEstadoCivil(value) : '';
  }

  onGradoInstruccionChange(value: unknown) {
    this.form.Grado_Instruccion = typeof value === 'string' ? this.resolverGradoInstruccion(value) : '';
  }

  private resolverGradoInstruccion(val: string): string {
    const v = (val ?? '').trim().toUpperCase();
    if (!v) return '';
    if (/^\d{3}$/.test(v)) return v;
    if (v.includes('SIN EDUCACI')) return '001';
    if (v.includes('ESPECIAL') && v.includes('INCOMPLETA')) return '002';
    if (v.includes('ESPECIAL') && v.includes('COMPLETA')) return '003';
    if (v.includes('PRIMARIA') && v.includes('INCOMPLETA')) return '004';
    if (v.includes('PRIMARIA') && v.includes('COMPLETA')) return '005';
    if (v.includes('SECUNDARIA') && v.includes('INCOMPLETA')) return '006';
    if (v.includes('SECUNDARIA') && v.includes('COMPLETA')) return '007';
    if ((v.includes('TÉCNICA') || v.includes('TECNICA')) && v.includes('INCOMPLETA')) return '008';
    if ((v.includes('TÉCNICA') || v.includes('TECNICA')) && v.includes('COMPLETA')) return '009';
    if (v.includes('SUPERIOR') && v.includes('INCOMPLETA')) return '010';
    if (v.includes('SUPERIOR') && v.includes('COMPLETA')) return '011';
    if (v.includes('UNIVERSITARIA') && v.includes('INCOMPLETA')) return '012';
    if (v.includes('UNIVERSITARIA') && v.includes('COMPLETA')) return '013';
    if (v.includes('BACHILLER')) return '014';
    if (v.includes('TITULADO')) return '015';
    if ((v.includes('MAESTRÍA') || v.includes('MAESTRIA')) && v.includes('INCOMPLETA')) return '016';
    if ((v.includes('MAESTRÍA') || v.includes('MAESTRIA')) && v.includes('COMPLETA') && !v.includes('GRADO')) return '017';
    if (v.includes('GRADO') && (v.includes('MAESTRÍA') || v.includes('MAESTRIA'))) return '018';
    if (v.includes('DOCTORADO') && v.includes('INCOMPLETO')) return '019';
    if (v.includes('DOCTORADO') && v.includes('COMPLETO')) return '020';
    if (v.includes('DOCTOR')) return '021';
    if (v.includes('OTROS')) return '022';
    return '';
  }

  /**
   * Busca el value (iddocumento) del banco cuya descripción coincida
   * con el texto que devuelve el backend en banco_Cts.
   * Se hace match bidireccional para cubrir truncados o variantes.
   */
  private resolverBancoPorDescripcion(descripcion: string): string {
    if (!descripcion) return '';
    const desc = descripcion.toUpperCase();
    const banco = this.bancos.find(b =>
      b.label?.toUpperCase().includes(desc) || desc.includes(b.label?.toUpperCase())
    );
    return banco?.value ?? '';
  }

  // ── Bancos ────────────────────────────────────────────────────────────────
  cargarBancos() {
    this.masterService.Bancos('001').subscribe({
      next: (response) => {
        if (response?.success && Array.isArray(response.data)) {
          this.bancos = response.data.map((b: any) => ({
            label: b.descripcion?.trim(),
            value: b.iddocumento?.trim()
          }));
          // Re-resolver banco si el personal ya fue cargado antes que los bancos
          if (this.personalSeleccionado) {
            this.form.IdBanco = this.resolverBancoPorDescripcion(
              this.personalSeleccionado.banco_Cts?.trim() ?? ''
            );
          }
        }
      },
      error: () => {}
    });
  }

  // ── Ubigeos (para el select de distrito) ─────────────────────────────────
  cargarUbigeos() {
    this.cargandoUbigeos = true;
    this.apiService.listarUbigeosPersonal().subscribe({
      next: (response) => {
        this.cargandoUbigeos = false;
        const data = response?.data ?? [];
        if (Array.isArray(data)) {
          this.ubigeos = data.map((u: any) => ({
            label: u.descripcion?.trim() ?? '',
            value: u.idubigeo ?? ''
          }));
        }
        // Si el personal ya estaba cargado, precargar el distrito en el select
        if (this.personalSeleccionado) {
          this.distSeleccionado = this.personalSeleccionado.idUbigeo ?? '';
        }
      },
      error: () => {
        this.cargandoUbigeos = false;
        this.ubigeos = [];
      }
    });
  }

  // ── Ubigeo (departamento / provincia / distrito) ──────────────────────────
  cargarDepartamentos() {
    this.cargandoDep = true;
    this.apiService.listarDepartamentos().subscribe({
      next: (res) => {
        this.cargandoDep = false;
        const data = res?.data ?? res ?? [];
        if (Array.isArray(data)) {
          this.departamentos = data.map((d: any) => ({
            label: d.descripcion?.trim() ?? d.DESCRIPCION?.trim() ?? '',
            value: d.iddepartamento?.trim() ?? d.IDDEPARTAMENTO?.trim() ?? ''
          }));
        }
      },
      error: () => { this.cargandoDep = false; }
    });
  }

  cargarProvincias(codigoDep: string) {
    this.cargandoProv = true;
    this.provincias = [];
    this.apiService.listarProvincias(codigoDep).subscribe({
      next: (res) => {
        this.cargandoProv = false;
        const data = res?.data ?? res ?? [];
        if (Array.isArray(data)) {
          this.provincias = data.map((p: any) => ({
            label: p.descripcion?.trim() ?? p.DESCRIPCION?.trim() ?? '',
            value: codigoDep + (p.idprovincia?.trim() ?? p.IDPROVINCIA?.trim() ?? '')
          }));
        }
      },
      error: () => { this.cargandoProv = false; }
    });
  }

  /**
   * Precarga dep → prov → distrito a partir del idUbigeo completo (6 dígitos).
   * El select de distrito usa `ubigeos` (ya cargado), por lo que solo asignamos
   * distSeleccionado con el idubigeo completo.
   */
  private precargarUbigeo(idUbigeo: string) {
    this.depSeleccionado  = '';
    this.provSeleccionada = '';
    this.distSeleccionado = '';
    this.provincias = [];

    if (!idUbigeo || idUbigeo.length < 6) return;

    const dep      = idUbigeo.substring(0, 2);   // ej: '04'
    const provCode = idUbigeo.substring(2, 4);   // ej: '01'
    const provKey  = dep + provCode;              // ej: '0401'

    this.depSeleccionado = dep;
    this.cargandoProv = true;

    this.apiService.listarProvincias(dep).subscribe({
      next: (res) => {
        this.cargandoProv = false;
        const data = res?.data ?? res ?? [];
        if (Array.isArray(data)) {
          this.provincias = data.map((p: any) => ({
            label: p.descripcion?.trim() ?? '',
            value: dep + (p.idprovincia?.trim() ?? '')
          }));
        }
        this.provSeleccionada = provKey;

        // El distrito se muestra directamente desde `ubigeos` con el id completo
        this.distSeleccionado = idUbigeo;
        this.form.IdUbigeo    = idUbigeo;
        // También sincronizamos ubigeoSeleccionado para el mapa
        this.ubigeoSeleccionado = idUbigeo;
      },
      error: () => { this.cargandoProv = false; }
    });
  }

  onDepChange() {
    this.provSeleccionada = '';
    this.distSeleccionado = '';
    this.provincias = [];
    this.form.IdUbigeo = '';
    if (!this.depSeleccionado) return;

    this.cargandoProv = true;
    this.apiService.listarProvincias(this.depSeleccionado).subscribe({
      next: (res) => {
        this.cargandoProv = false;
        const data = res?.data ?? res ?? [];
        if (Array.isArray(data)) {
          this.provincias = data.map((p: any) => ({
            label: p.descripcion?.trim() ?? '',
            value: this.depSeleccionado + (p.idprovincia?.trim() ?? '')
          }));
        }
      },
      error: () => { this.cargandoProv = false; }
    });
  }

  onProvChange() {
    this.distSeleccionado = '';
    this.form.IdUbigeo = '';
    // No necesitamos cargar distritos — el select ya usa ubigeos completos
  }

  onDistChange() {
    this.form.IdUbigeo      = this.distSeleccionado;
    this.ubigeoSeleccionado = this.distSeleccionado;
  }

  // ── Variables ─────────────────────────────────────────────────────────────
  private parseContacto(valor: string, contacto: Contacto) {
    if (!valor?.trim()) {
      contacto.nombre = '';
      contacto.telefono = '';
      contacto.parentesco = '';
      return;
    }
    const parts = valor.split(',');
    contacto.nombre     = parts[0]?.trim() ?? '';
    contacto.telefono   = parts[1]?.trim() ?? '';
    contacto.parentesco = parts[2]?.trim() ?? '';
  }

  private formatContacto(c: Contacto): string {
    return [c.nombre, c.telefono, c.parentesco].join(',');
  }

  private cargarVariablesPersonal(documento: string) {
    this.variablesCargadas = false;
    const dni = (documento ?? '').trim();
    if (!dni) {
      this.cargandoVariables = false;
      return;
    }

    this.cargandoVariables = true;
    this.apiService.listarVariablesPersonal(dni).subscribe({
      next: (response) => {
        this.cargandoVariables = false;
        this.varGrupoSanguineo = '';
        this.varAlergias       = '';
        this.varMedicinas      = '';
        this.varTallaCamisa    = '';
        this.varTallaPolo      = '';
        this.varTallaPantalon  = '';
        this.varTallaMameluco  = '';
        this.varTallaZapatos   = '';
        this.contacto1 = { nombre: '', telefono: '', parentesco: '' };
        this.contacto2 = { nombre: '', telefono: '', parentesco: '' };

        this.variablesCargadas = Array.isArray(response?.data) && response.success !== false;
        const variables = this.variablesCargadas ? response.data as VariablePersonal[] : [];
        for (const variable of variables) {
          const id    = variable?.idvariable?.trim();
          const valor = variable?.valor ?? '';

          switch (id) {
            case '018': this.parseContacto(valor, this.contacto1); break;
            case '019': this.varGrupoSanguineo = valor; break;
            case '020': this.varAlergias       = valor; break;
            case '021': this.varMedicinas      = valor; break;
            case '022': this.parseContacto(valor, this.contacto2); break;
            case '023': this.varTallaCamisa    = valor; break;
            case '024': this.varTallaPolo      = valor; break;
            case '025': this.varTallaPantalon  = valor; break;
            case '026': this.varTallaMameluco  = valor; break;
            case '027': this.varTallaZapatos   = valor; break;
          }
        }
      },
      error: () => {
        this.cargandoVariables = false;
        this.varGrupoSanguineo = '';
        this.varAlergias       = '';
        this.varMedicinas      = '';
        this.varTallaCamisa    = '';
        this.varTallaPolo      = '';
        this.varTallaPantalon  = '';
        this.varTallaMameluco  = '';
        this.varTallaZapatos   = '';
        this.contacto1 = { nombre: '', telefono: '', parentesco: '' };
        this.contacto2 = { nombre: '', telefono: '', parentesco: '' };
      }
    });
  }

  // ── Foto del empleado ─────────────────────────────────────────────────────
  onSeleccionarFoto(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length || !this.personalSeleccionado) return;

    const archivoOriginal = input.files[0];
    input.value = '';

    if (!this.esImagen(archivoOriginal.name)) {
      this.messageService.add({
        severity: 'warn', summary: 'Formato inválido',
        detail: 'Solo se permiten imágenes (JPG, PNG, WEBP)', life: 3000
      });
      return;
    }

    const codigo = this.personalSeleccionado.codigo;
    const extension = archivoOriginal.name.split('.').pop() ?? 'jpg';
    const nombreFijo = `foto_${codigo}.${extension}`;
    const archivoRenombrado = new File([archivoOriginal], nombreFijo, { type: archivoOriginal.type });

    this.subiendoFoto.set(true);
    this.apiService.subirArchivoPersonal(codigo, archivoRenombrado, 'imagen')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.subiendoFoto.set(false);
          this.messageService.add({
            severity: 'success', summary: 'Foto actualizada',
            detail: 'La foto de perfil se actualizó correctamente', life: 3000
          });
          this.cargarArchivos(codigo);
        },
        error: () => {
          this.subiendoFoto.set(false);
          this.messageService.add({
            severity: 'error', summary: 'Error',
            detail: 'No se pudo subir la foto', life: 3000
          });
        }
      });
  }

  // ── Guardar ───────────────────────────────────────────────────────────────
  guardarPersonal() {
    if (!this.personalSeleccionado || this.cargando || this.cargandoVariables) return;

    if (!this.edicionDesdeListado && !this.tieneCertificadoUnicoLaboralPdf()) {
      this.messageService.add({
        severity: 'warn', summary: 'Documento requerido',
        detail: 'Falta el CERTIFICADO ÚNICO LABORAL en formato PDF', life: 4000
      });
      return;
    }

    this.form.Direccion_Referencia = this.construirReferenciaGuardada();
    this.cargando = true;
    const codigo = this.personalSeleccionado.codigo;
    const body = this.construirEditarPersonalPayload();
    const edit = this.apiService.editarPersonal(codigo, body);
    const variableSaves = !this.edicionDesdeListado || this.variablesCargadas ? [
      this.apiService.guardarVariablePersonal(codigo, '019', this.varGrupoSanguineo).pipe(catchError(() => of(null))),
      this.apiService.guardarVariablePersonal(codigo, '020', this.varAlergias).pipe(catchError(() => of(null))),
      this.apiService.guardarVariablePersonal(codigo, '021', this.varMedicinas).pipe(catchError(() => of(null))),
      this.apiService.guardarVariablePersonal(codigo, '018', this.formatContacto(this.contacto1)).pipe(catchError(() => of(null))),
      this.apiService.guardarVariablePersonal(codigo, '022', this.formatContacto(this.contacto2)).pipe(catchError(() => of(null))),
      this.apiService.guardarVariablePersonal(codigo, '023', this.varTallaCamisa).pipe(catchError(() => of(null))),
      this.apiService.guardarVariablePersonal(codigo, '024', this.varTallaPolo).pipe(catchError(() => of(null))),
      this.apiService.guardarVariablePersonal(codigo, '025', this.varTallaPantalon).pipe(catchError(() => of(null))),
      this.apiService.guardarVariablePersonal(codigo, '026', this.varTallaMameluco).pipe(catchError(() => of(null))),
      this.apiService.guardarVariablePersonal(codigo, '027', this.varTallaZapatos).pipe(catchError(() => of(null))),
    ] : [];

    forkJoin([edit, ...variableSaves]).subscribe({
      next: ([mainRes]) => {
        this.cargando = false;
        if ((mainRes as any)?.success) {
          if (this.edicionDesdeListado) {
            this.guardado.emit();
            return;
          }
          this.messageService.add({
            severity: 'success', summary: 'Guardado',
            detail: 'Los datos fueron actualizados correctamente', life: 3000
          });
          const usuario = this.getCookie('usuario');
          if (usuario) this.cargarPersonalPorDocumento(usuario);
        } else {
          this.messageService.add({
            severity: 'warn', summary: 'Advertencia',
            detail: (mainRes as any)?.message ?? 'No se pudo actualizar el registro', life: 3000
          });
        }
      },
      error: () => {
        this.cargando = false;
        this.messageService.add({
          severity: 'error', summary: 'Error',
          detail: 'Ocurrió un error al guardar los datos', life: 3000
        });
      }
    });
  }

  private construirEditarPersonalPayload() {
    const estadoCivil = this.resolverEstadoCivil(this.form.Estado_Civil);
    const gradoInstruccion = this.resolverGradoInstruccion(this.form.Grado_Instruccion);

    return {
      Nombres: this.form.Nombres,
      A_Paterno: this.form.A_Paterno,
      A_Materno: this.form.A_Materno,
      NroDocumento: this.form.NroDocumento,
      Fecha_Nacimiento: this.form.Fecha_Nacimiento,
      Sexo: this.form.Sexo,
      Telefono: this.form.Telefono,
      Telefono2: this.form.Telefono2,
      Celular: this.form.Celular,
      Email: this.form.Email,
      Descripcion_Via: this.form.Descripcion_Via,
      Descripcion_Via2: this.form.Descripcion_Via2,
      IdUbigeo: this.form.IdUbigeo,
      Direccion_Numero: this.form.Direccion_Numero,
      Direccion_Interior: this.form.Direccion_Interior,
      Direccion_Manzana: this.form.Direccion_Manzana,
      Direccion_Lote: this.form.Direccion_Lote,
      Direccion_Block: this.form.Direccion_Block,
      Direccion_Etapa: this.form.Direccion_Etapa,
      Direccion_Kilometro: this.form.Direccion_Kilometro,
      Descripcion_Zona: this.form.Descripcion_Zona,
      Direccion_Referencia: this.form.Direccion_Referencia,
      Estado_Civil: estadoCivil,
      Grado_Instruccion: gradoInstruccion,
      Nro_Hijos: this.form.Nro_Hijos,
      IdEstadoCivil: estadoCivil,
      IdNivelEstudio: gradoInstruccion,
      Cuenta_Banco: '',
      IdBanco: this.form.IdBanco,
      Cuenta_Cts: this.form.Cuenta_Cts,
      IdBancoCts: this.form.IdBanco,
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // GALERÍA DE ARCHIVOS
  // ══════════════════════════════════════════════════════════════════════════

  cargarArchivos(codigo: string): void {
    this.consultaArchivos?.unsubscribe();
    this.cargandoArchivos.set(true);
    this.errorArchivos.set(false);

    this.consultaArchivos = this.apiService.listarArchivosPersonal(codigo)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          const archivos = this.obtenerListaArchivos(response);
          this.archivos.set(archivos.map(a => {
            const nombre = a.nombre ?? a.name ?? '';
            return { nombre, url: a.url ?? a.ruta ?? '', esImagen: this.esImagen(nombre) };
          }));
          this.errorArchivos.set(response?.success === false);
          this.cargandoArchivos.set(false);
        },
        error: () => {
          this.archivos.set([]);
          this.errorArchivos.set(true);
          this.cargandoArchivos.set(false);
        }
      });
  }

  onSeleccionarArchivo(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length || !this.personalSeleccionado) return;

    const archivo = input.files[0];
    input.value = '';

    const tipoArchivo = this.esImagen(archivo.name) ? 'imagen' : 'pdf';
    const carpeta = this.personalSeleccionado.codigo;

    this.subiendoArchivo.set(true);

    this.apiService.subirArchivoPersonal(carpeta, archivo, tipoArchivo)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.subiendoArchivo.set(false);
          this.messageService.add({
            severity: 'success', summary: 'Subido',
            detail: `${archivo.name} subido correctamente`, life: 3000
          });
          this.cargarArchivos(carpeta);
        },
        error: () => {
          this.subiendoArchivo.set(false);
          this.messageService.add({
            severity: 'error', summary: 'Error',
            detail: `No se pudo subir ${archivo.name}`, life: 3000
          });
        }
      });
  }

  abrirFotoEmpleado(): void {
    const foto = this.fotoEmpleado();
    if (foto) this.abrirLightbox(foto);
  }

  abrirLightbox(url: string) { this.imagenVistaPrevia = url; }
  cerrarLightbox() { this.imagenVistaPrevia = null; }
  abrirArchivo(url: string) { window.open(url, '_blank'); }


  private obtenerListaArchivos(response: any): any[] {
    if (Array.isArray(response)) return response;
    if (response?.success && Array.isArray(response.data)) return response.data;
    return [];
  }

  esImagen(nombre: string): boolean {
    return /\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(nombre);
  }

  private esPdf(nombre: string): boolean {
    return /\.pdf$/i.test(nombre);
  }

  private esFotoPerfil(nombre: string): boolean {
    if (!this.personalSeleccionado) return false;

    return nombre.toLowerCase().startsWith(`foto_${this.personalSeleccionado.codigo}`.toLowerCase());
  }

  private tieneCertificadoUnicoLaboralPdf(): boolean {
    return this.archivos().some((archivo) => {
      const nombre = archivo.nombre ?? '';
      return !this.esFotoPerfil(nombre) && this.esPdf(nombre);
    });
  }

  getNombreCorto(nombre: string): string {
    return nombre.length > 22 ? nombre.substring(0, 19) + '...' : nombre;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // BENEFICIARIOS
  // ══════════════════════════════════════════════════════════════════════════

  cargarBeneficiarios(codigo: string) {
    this.cargandoBeneficiarios = true;
    this.apiService.listarBeneficiarios(codigo).subscribe({
      next: (response) => {
        this.cargandoBeneficiarios = false;
        if (response?.success && Array.isArray(response.data)) {
          this.beneficiarios = response.data.map((b: any) => this.mapearBeneficiarioDesdeBackend(b));
        }
      },
      error: () => {
        this.cargandoBeneficiarios = false;
      }
    });
  }

  agregarBeneficiarioPorDocumento(documento: string, tipoDocumento: string) {
    const documentoLimpio = (documento ?? '').trim();
    const tipoDoc = this.normalizarTipoDocumentoBeneficiario(tipoDocumento);
    if (!this.esDocumentoBeneficiarioValido(documentoLimpio, tipoDoc)) return;

    if (this.beneficiarios.some(b => b.dni === documentoLimpio && b.tipoDocumento === tipoDoc)) {
      this.messageService.add({
        severity: 'warn', summary: 'Duplicado', detail: 'Este documento ya fue agregado', life: 3000
      });
      return;
    }

    const nuevo: Beneficiario = {
      item: '', tipoDocumento: tipoDoc, dni: documentoLimpio, nombres: '', apellidoPaterno: '',
      apellidoMaterno: '', fechaNacimiento: '', sexo: '',
      buscando: true, guardando: false, guardado: false, editando: false, error: ''
    };
    this.beneficiarios = [...this.beneficiarios, nuevo];
    this.nuevoBeneficiarioDocumento = '';

    const consulta$ = tipoDoc === '04'
      ? this.masterService.factilizaCee(documentoLimpio)
      : this.masterService.factiliza(documentoLimpio);

    consulta$.subscribe({
      next: (res) => {
        nuevo.buscando = false;
        if (res?.success && res?.data) {
          const d = res.data;
          nuevo.nombres = d.nombres ?? d.nombre ?? '';
          nuevo.apellidoPaterno = d.apellido_paterno ?? d.a_Paterno ?? d.a_PATERNO ?? '';
          nuevo.apellidoMaterno = d.apellido_materno ?? d.a_Materno ?? d.a_MATERNO ?? '';
          nuevo.fechaNacimiento = this.normalizarFechaParaInput(
            d.fecha_nacimiento ?? d.fechaNacimiento ?? d.fecha_Nacimiento ?? d.fechA_NACIMIENTO ?? ''
          );
          nuevo.sexo = d.sexo ?? '';
        } else {
          nuevo.error = 'No encontrado en Factiliza';
        }
        this.beneficiarios = [...this.beneficiarios];
      },
      error: () => {
        nuevo.buscando = false;
        nuevo.error = 'Error al consultar Factiliza';
        this.beneficiarios = [...this.beneficiarios];
      }
    });
  }

guardarBeneficiario(b: Beneficiario) {
  if (!this.personalSeleccionado || b.buscando) return;

  b.fechaNacimiento = this.formatearFechaNacimientoConGuiones(b.fechaNacimiento);
  if (b.fechaNacimiento && !/^\d{4}-\d{2}-\d{2}$/.test(b.fechaNacimiento)) {
    this.messageService.add({
      severity: 'warn', summary: 'Fecha inválida', detail: 'Use el formato YYYY-MM-DD', life: 3000
    });
    return;
  }

  const request: BeneficiarioRequest = this.construirRequestBeneficiario(b);

  console.log('[guardarBeneficiario] codigo:', this.personalSeleccionado.codigo);
  console.log('[guardarBeneficiario] request:', JSON.stringify(request, null, 2));

  b.guardando = true;
  const codigo = this.personalSeleccionado.codigo;

  const operacion$ = (b.guardado && b.editando && b.item)
    ? this.apiService.eliminarBeneficiario(codigo, b.item)
    : of({ success: true });

  operacion$.subscribe({
    next: (response) => {
      if (b.guardado && b.editando && b.item && !(response?.success || response?.data?.success)) {
        b.guardando = false;
        b.error = response?.data?.message ?? 'No se pudo reemplazar el beneficiario';
        this.beneficiarios = [...this.beneficiarios];
        this.messageService.add({
          severity: 'warn', summary: 'Advertencia', detail: b.error, life: 3000
        });
        return;
      }

      this.apiService.crearBeneficiario(codigo, request).subscribe({
        next: (crearResponse) => {
          console.log('[guardarBeneficiario] response:', JSON.stringify(crearResponse, null, 2));
          b.guardando = false;
          if (crearResponse?.success) {
            b.guardado = true;
            b.editando = false;
            if (crearResponse.data?.item) b.item = crearResponse.data.item;
            this.beneficiarios = [...this.beneficiarios];
            this.messageService.add({
              severity: 'success', summary: 'Guardado',
              detail: `Beneficiario ${b.dni} guardado correctamente`, life: 3000
            });
          } else {
            b.error = crearResponse?.message ?? 'No se pudo guardar';
            this.beneficiarios = [...this.beneficiarios];
            this.messageService.add({
              severity: 'warn', summary: 'Advertencia', detail: b.error, life: 3000
            });
          }
        },
        error: (err) => {
          console.error('[guardarBeneficiario] error:', err);
          console.error('[guardarBeneficiario] error status:', err?.status);
          console.error('[guardarBeneficiario] error body:', JSON.stringify(err?.error, null, 2));
          b.guardando = false;
          b.error = 'Error al guardar el beneficiario';
          this.beneficiarios = [...this.beneficiarios];
          this.messageService.add({
            severity: 'error', summary: 'Error', detail: b.error, life: 3000
          });
        }
      });
    },
    error: () => {
      b.guardando = false;
      b.error = 'Error al reemplazar el beneficiario';
      this.beneficiarios = [...this.beneficiarios];
      this.messageService.add({
        severity: 'error', summary: 'Error', detail: b.error, life: 3000
      });
    }
  });
}

  onFechaNacimientoInput(b: Beneficiario) {
    b.fechaNacimiento = this.formatearFechaNacimientoConGuiones(b.fechaNacimiento);
  }

  private formatearFechaNacimientoConGuiones(valor: string): string {
    const soloNumeros = (valor ?? '').replace(/\D/g, '').substring(0, 8);
    const partes: string[] = [];
    if (soloNumeros.length > 0) partes.push(soloNumeros.substring(0, 4));
    if (soloNumeros.length > 4) partes.push(soloNumeros.substring(4, 6));
    if (soloNumeros.length > 6) partes.push(soloNumeros.substring(6, 8));
    return partes.join('-');
  }

  private construirRequestBeneficiario(b: Beneficiario): BeneficiarioRequest {
    return {
      item: b.item ?? '',
      a_Paterno: b.apellidoPaterno,
      a_Materno: b.apellidoMaterno,
      nombres: b.nombres,
      nroDocumento: b.dni,
      fechaNacimiento: b.fechaNacimiento
        ? `${b.fechaNacimiento}T00:00:00.000Z`
        : null,
      situacion: 'A',
      idDocIdentidad: this.normalizarTipoDocumentoBeneficiario(b.tipoDocumento),
      idVinculo: '1'
    };
  }

  habilitarEdicion(b: Beneficiario) {
    b.editando = true;
    b.error = '';
    this.beneficiarios = [...this.beneficiarios];
  }

  cancelarEdicion(b: Beneficiario, index: number) {
    if (!b.guardado) {
      this.beneficiarios = this.beneficiarios.filter((_, i) => i !== index);
    } else {
      b.editando = false;
      b.error = '';
      this.beneficiarios = [...this.beneficiarios];
      this.cargarBeneficiarios(this.personalSeleccionado!.codigo);
    }
  }

  eliminarBeneficiario(b: Beneficiario, index: number) {
    if (!this.personalSeleccionado) return;

    // Si no está guardado en BD, solo quitar del array local
    if (!b.guardado || !b.item) {
      this.beneficiarios = this.beneficiarios.filter((_, i) => i !== index);
      return;
    }

    b.guardando = true;
    this.apiService.eliminarBeneficiario(this.personalSeleccionado.codigo, b.item).subscribe({
      next: (response) => {
        b.guardando = false;
        if (response?.success || response?.data?.success) {
          this.beneficiarios = this.beneficiarios.filter((_, i) => i !== index);
          this.messageService.add({
            severity: 'success', summary: 'Eliminado',
            detail: `Beneficiario ${b.dni} eliminado correctamente`, life: 3000
          });
        } else {
          this.messageService.add({
            severity: 'warn', summary: 'Advertencia',
            detail: response?.data?.message ?? 'No se pudo eliminar', life: 3000
          });
        }
      },
      error: () => {
        b.guardando = false;
        this.messageService.add({
          severity: 'error', summary: 'Error',
          detail: 'Error al eliminar el beneficiario', life: 3000
        });
      }
    });
  }
  salir(): void {
    if (this.edicionDesdeListado) {
      this.cerrado.emit();
    } else {
      this.router.navigate(['/homePersonal']);
    }
  }

  onReferenciaInput(): void {
    this.referenciaTexto = this.referenciaTexto.replace(/[^a-zA-Z\s]/g, '');
    this.form.Direccion_Referencia = this.referenciaTexto;
  }

  async buscarReferenciaEnMapa(): Promise<void> {
    this.errorMapaReferencia = '';
    this.asegurarMapaReferencia();
    this.cargandoMapaReferencia = true;

    try {
      const coordenadas = await this.buscarCoordenadasPorConsultas(this.construirConsultasReferencia());
      if (coordenadas) {
        this.actualizarUbicacionReferencia(coordenadas.latitud, coordenadas.longitud, true);
        return;
      }

      if (!(await this.ubicarPorUbigeo(this.ubigeoFallback, true))) {
        this.ubigeoSeleccionado = this.ubigeoFallback;
        this.form.IdUbigeo = this.ubigeoFallback;
        this.actualizarUbicacionReferencia(-16.398814, -71.536907, true);
      }
      this.errorMapaReferencia = 'No se encontró la referencia. Se ubicó el mapa en 040101; ingrese una referencia más exacta.';
    } catch {
      this.errorMapaReferencia = 'No se pudo obtener la ubicación en el mapa.';
    } finally {
      this.cargandoMapaReferencia = false;
    }
  }

  getTextoCoordenadasReferencia(): string {
    if (this.referenciaLatitud == null || this.referenciaLongitud == null) {
      return 'Sin coordenadas seleccionadas';
    }
    return `${this.referenciaLatitud.toFixed(6)}, ${this.referenciaLongitud.toFixed(6)}`;
  }

  puedeBuscarBeneficiario(): boolean {
    return this.esDocumentoBeneficiarioValido(
      this.nuevoBeneficiarioDocumento,
      this.nuevoBeneficiarioTipoDocumento
    );
  }

  getPlaceholderDocumentoBeneficiario(): string {
    return this.nuevoBeneficiarioTipoDocumento === '04'
      ? 'Carné de extranjería'
      : 'DNI del beneficiario (8 dígitos)';
  }

  getMaxLengthDocumentoBeneficiario(): number {
    return this.nuevoBeneficiarioTipoDocumento === '04' ? 12 : 8;
  }

  getEtiquetaTipoDocumentoBeneficiario(tipoDocumento: string): string {
    return this.normalizarTipoDocumentoBeneficiario(tipoDocumento) === '04' ? 'CEE' : 'DNI';
  }

  private resetearReferenciaMapa(): void {
    this.referenciaTexto = '';
    this.referenciaLatitud = null;
    this.referenciaLongitud = null;
    this.errorMapaReferencia = '';
    this.cargandoMapaReferencia = false;
    this.mapaReferenciaPreparado = false;
    if (this.referenciaTimeout) {
      clearTimeout(this.referenciaTimeout);
      this.referenciaTimeout = null;
    }
    if (this.markerReferencia) {
      this.markerReferencia.remove();
      this.markerReferencia = null;
    }
    if (this.mapaReferencia) {
      this.mapaReferencia.remove();
      this.mapaReferencia = null;
    }
  }

  private descomponerReferenciaGuardada(valor: string): { texto: string; latitud: number | null; longitud: number | null } {
    const limpio = `${valor ?? ''}`.trim();
    if (!limpio) return { texto: '', latitud: null, longitud: null };

    const partes = limpio.split(',').map(parte => parte.trim()).filter(Boolean);
    if (partes.length < 3) return { texto: limpio, latitud: null, longitud: null };

    const latitud  = Number(partes[partes.length - 2]);
    const longitud = Number(partes[partes.length - 1]);

    if (Number.isNaN(latitud) || Number.isNaN(longitud)) {
      return { texto: limpio, latitud: null, longitud: null };
    }

    return {
      texto: partes.slice(0, -2).join(', '),
      latitud,
      longitud
    };
  }

  private construirReferenciaGuardada(): string {
    const referencia = this.referenciaTexto.trim();
    if (!referencia) return '';
    if (this.referenciaLatitud == null || this.referenciaLongitud == null) return referencia;
    return `${referencia},${this.referenciaLatitud.toFixed(6)},${this.referenciaLongitud.toFixed(6)}`;
  }

  private construirConsultasReferencia(idUbigeo?: string): string[] {
    const codigoUbigeo = (idUbigeo ?? this.ubigeoSeleccionado) || this.form.IdUbigeo || this.ubigeoFallback;
    const ubigeo    = this.getTextoUbigeoPorId(codigoUbigeo).texto;
    const referencia = this.referenciaTexto.trim();
    const zona      = `${this.form.Descripcion_Zona ?? ''}`.trim();
    const via       = `${this.form.Descripcion_Via ?? ''}`.trim();
    const via2      = `${this.form.Descripcion_Via2 ?? ''}`.trim();
    const numero    = this.form.Direccion_Numero != null ? `${this.form.Direccion_Numero}`.trim() : '';
    const kilometro = `${this.form.Direccion_Kilometro ?? ''}`.trim();
    const manzana   = `${this.form.Direccion_Manzana ?? ''}`.trim();
    const lote      = `${this.form.Direccion_Lote ?? ''}`.trim();

    const numeroKmMz = [
      numero    ? `N° ${numero}`   : '',
      kilometro ? `KM ${kilometro}` : '',
      manzana   ? `Mz ${manzana}`  : '',
      lote      ? `Lote ${lote}`   : ''
    ].filter(Boolean).join(' ');

    const numeroCompuesto = [via2, numeroKmMz].filter(Boolean).join(' ').trim();

    const candidatos = [
      [referencia, ubigeo, 'Peru'],
      [zona, ubigeo, 'Peru'],
      [via, numeroCompuesto, ubigeo, 'Peru'],
      [via, ubigeo, 'Peru'],
      [via, via2, ubigeo, 'Peru'],
      [referencia, zona, ubigeo, 'Peru'],
      [referencia, via, numeroCompuesto, ubigeo, 'Peru'],
      [zona, via, numeroCompuesto, ubigeo, 'Peru'],
      [via, zona, ubigeo, 'Peru']
    ];

    return candidatos
      .map(partes => partes.filter(Boolean).join(', ').trim())
      .filter((valor, index, array) => !!valor && array.indexOf(valor) === index);
  }

  private async configurarMapaReferenciaInicial(): Promise<void> {
    this.cargandoMapaReferencia = true;
    this.mapaReferenciaPreparado = false;
    this.errorMapaReferencia = '';

    try {
      const tieneReferenciaGuardada = Number.isFinite(this.referenciaLatitud) && Number.isFinite(this.referenciaLongitud);
      if (tieneReferenciaGuardada) {
        const latitud = this.referenciaLatitud as number;
        const longitud = this.referenciaLongitud as number;
        await this.mostrarUbicacionReferenciaInicial(latitud, longitud, true);
        return;
      }

      if (this.edicionDesdeListado) {
        this.mapaReferenciaPreparado = true;
        this.cargandoMapaReferencia = false;
        await this.esperarContenedorMapaReferencia();
        if (this.asegurarMapaReferencia()) {
          this.mapaReferencia?.setView(this.coordenadaReferenciaDefault, 12);
        }
        return;
      }

      const ubigeoObjetivo = this.form.IdUbigeo?.trim() || this.ubigeoSeleccionado || this.ubigeoFallback;

      if (await this.ubicarPorUbigeo(ubigeoObjetivo, true)) return;

      const coordenadasDireccion = await this.buscarCoordenadasPorConsultas(this.construirConsultasReferencia(ubigeoObjetivo));
      if (coordenadasDireccion) {
        await this.mostrarUbicacionReferenciaInicial(coordenadasDireccion.latitud, coordenadasDireccion.longitud, true);
        return;
      }

      if (ubigeoObjetivo !== this.ubigeoFallback && await this.ubicarPorUbigeo(this.ubigeoFallback, true)) return;

      this.ubigeoSeleccionado = this.ubigeoFallback;
      this.form.IdUbigeo = this.ubigeoFallback;
      await this.mostrarUbicacionReferenciaInicial(this.coordenadaReferenciaDefault[0], this.coordenadaReferenciaDefault[1], false);
    } catch {
      this.errorMapaReferencia = 'No se pudo cargar la ubicación inicial en el mapa.';
      await this.mostrarUbicacionReferenciaInicial(this.coordenadaReferenciaDefault[0], this.coordenadaReferenciaDefault[1], false);
    } finally {
      this.cargandoMapaReferencia = false;
    }
  }

  private async mostrarUbicacionReferenciaInicial(latitud: number, longitud: number, aplicarZoom: boolean): Promise<void> {
    this.referenciaLatitud = latitud;
    this.referenciaLongitud = longitud;
    this.mapaReferenciaPreparado = true;
    this.cargandoMapaReferencia = false;

    await this.esperarContenedorMapaReferencia();
    this.actualizarUbicacionReferencia(latitud, longitud, true, aplicarZoom);
    setTimeout(() => this.mapaReferencia?.invalidateSize(), 0);
  }

  private async esperarContenedorMapaReferencia(): Promise<void> {
    for (let intento = 0; intento < 10; intento += 1) {
      if (this.destroyRef.destroyed || this.contenedorMapa()) return;
      await new Promise(resolve => setTimeout(resolve, intento === 0 ? 0 : 50));
    }
  }

  private asegurarMapaReferencia(): boolean {
    if (this.mapaReferencia) {
      setTimeout(() => this.mapaReferencia?.invalidateSize(), 0);
      return true;
    }

    const contenedorMapa = this.contenedorMapa()?.nativeElement;
    if (this.destroyRef.destroyed || !contenedorMapa) {
      return false;
    }

    this.mapaReferencia = L.map(contenedorMapa, { zoomControl: true }).setView([-12.046374, -77.042793], 12);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(this.mapaReferencia);

    this.mapaReferencia.on('click', (event: L.LeafletMouseEvent) => {
      this.actualizarUbicacionReferencia(event.latlng.lat, event.latlng.lng, false);
    });

    setTimeout(() => this.mapaReferencia?.invalidateSize(), 0);
    return true;
  }

  private actualizarUbicacionReferencia(latitud: number, longitud: number, centrarMapa: boolean, aplicarZoom: boolean = true): void {
    this.referenciaLatitud = latitud;
    this.referenciaLongitud = longitud;
    this.errorMapaReferencia = '';
    if (!this.asegurarMapaReferencia()) return;

    if (!this.mapaReferencia) return;

    if (!this.markerReferencia) {
      this.markerReferencia = L.marker([latitud, longitud], {
        draggable: true,
        icon: this.iconoMapa
      }).addTo(this.mapaReferencia);

      this.markerReferencia.on('dragend', () => {
        const posicion = this.markerReferencia?.getLatLng();
        if (!posicion) return;
        this.referenciaLatitud  = posicion.lat;
        this.referenciaLongitud = posicion.lng;
      });
    } else {
      this.markerReferencia.setLatLng([latitud, longitud]);
    }

    if (centrarMapa) {
      if (aplicarZoom) {
        this.mapaReferencia.setView([latitud, longitud], 17);
      } else {
        this.mapaReferencia.panTo([latitud, longitud]);
      }
    }
  }

  private async buscarCoordenadasPorConsultas(consultas: string[]): Promise<{ latitud: number; longitud: number } | null> {
    for (const query of consultas) {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=pe&bounded=1&viewbox=-81.4,0.1,-68.4,-18.6&limit=1&q=${encodeURIComponent(query)}`;
      const response = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!response.ok) continue;
      const data = await response.json();
      const resultado = Array.isArray(data) ? data[0] : null;
      if (resultado?.lat && resultado?.lon) {
        const latitud = Number(resultado.lat);
        const longitud = Number(resultado.lon);
        if (!this.estaDentroDePeru(latitud, longitud)) continue;
        return { latitud, longitud };
      }
    }
    return null;
  }

  private estaDentroDePeru(latitud: number, longitud: number): boolean {
    return latitud >= this.limitesPeru.latMin &&
      latitud <= this.limitesPeru.latMax &&
      longitud >= this.limitesPeru.lonMin &&
      longitud <= this.limitesPeru.lonMax;
  }

  private async ubicarPorUbigeo(idUbigeo: string, centrarMapa: boolean): Promise<boolean> {
    const ubicacion = this.getTextoUbigeoPorId(idUbigeo);
    if (!ubicacion.texto) return false;
    const coordenadas = await this.buscarCoordenadasPorConsultas([`${ubicacion.texto}, Peru`]);
    if (!coordenadas) return false;
    this.ubigeoSeleccionado = idUbigeo;
    this.form.IdUbigeo = idUbigeo;

    if (this.mapaReferenciaPreparado) {
      this.actualizarUbicacionReferencia(coordenadas.latitud, coordenadas.longitud, centrarMapa, !ubicacion.esRespaldo);
    } else {
      await this.mostrarUbicacionReferenciaInicial(coordenadas.latitud, coordenadas.longitud, !ubicacion.esRespaldo);
    }

    return true;
  }

  private getTextoUbigeoPorId(idUbigeo: string): { texto: string; esRespaldo: boolean } {
    const codigo = `${idUbigeo ?? ''}`.trim();
    if (!codigo) return { texto: '', esRespaldo: false };

    const etiquetaDistrito = `${this.ubigeos.find(u => u.value === codigo)?.label ?? ''}`.trim();
    if (etiquetaDistrito) return { texto: etiquetaDistrito, esRespaldo: false };

    const codigoDep = codigo.substring(0, 2);
    const codigoProv = codigo.substring(0, 4);

    const nombreDep = `${this.departamentos.find(d => d.value === codigoDep)?.label ?? ''}`.trim();
    const nombreProv = `${this.provincias.find(p => p.value === codigoProv)?.label ?? ''}`.trim();

    if (nombreDep && nombreProv) return { texto: `${nombreProv}, ${nombreDep}`, esRespaldo: true };
    if (nombreDep) return { texto: nombreDep, esRespaldo: true };
    if (nombreProv) return { texto: nombreProv, esRespaldo: true };

    return { texto: '', esRespaldo: false };
  }

  private mapearBeneficiarioDesdeBackend(b: any): Beneficiario {
    return {
      item: b.item ?? b.codigo ?? '',
      tipoDocumento: this.normalizarTipoDocumentoBeneficiario(
        b.iddocidentidad ?? b.idDocIdentidad ?? b.IdDocIdentidad ?? b.tipoDocumento ?? b.idDocumento
      ),
      dni: b.nroDocumento ?? b.nrodocumento ?? b.dni ?? '',
      nombres: b.nombres ?? b.nombre ?? '',
      apellidoPaterno: b.a_Paterno ?? b.a_PATERNO ?? b.apellidoPaterno ?? '',
      apellidoMaterno: b.a_Materno ?? b.a_MATERNO ?? b.apellidoMaterno ?? '',
      fechaNacimiento: this.normalizarFechaParaInput(
        b.fecha_Nacimiento ?? b.fechA_NACIMIENTO ?? b.fechaNacimiento ?? ''
      ),
      sexo: b.sexo ?? '',
      buscando: false, guardando: false, guardado: true, editando: false, error: ''
    };
  }

  private normalizarTipoDocumentoBeneficiario(tipoDocumento: string): string {
    return `${tipoDocumento ?? ''}`.trim() === '04' ? '04' : '01';
  }

  private esDocumentoBeneficiarioValido(documento: string, tipoDocumento: string): boolean {
    const valor   = (documento ?? '').trim();
    const tipoDoc = this.normalizarTipoDocumentoBeneficiario(tipoDocumento);
    if (!valor) return false;
    if (tipoDoc === '01') return /^\d{8}$/.test(valor);
    return true;
  }

  private normalizarFechaParaInput(fecha: string): string {
    const valor = `${fecha ?? ''}`.trim();
    if (!valor) return '';
    if (/^\d{4}-\d{2}-\d{2}/.test(valor)) return valor.substring(0, 10);
    const partes = valor.split('/');
    if (partes.length === 3) {
      const [dia, mes, anio] = partes;
      if (dia && mes && anio) return `${anio}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
    }
    return valor;
  }

  // ── Helpers ───────────────────────────────────────────────────────────────
  getNombreCompleto(): string {
    if (!this.personalSeleccionado) return '';
    const p = this.personalSeleccionado;
    return `${p.nombres ?? ''} ${p.apellido_Paterno ?? ''} ${p.apellido_Materno ?? ''}`.trim();
  }
}
