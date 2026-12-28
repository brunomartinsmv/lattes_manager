// Chamadas aos comandos do aplicativo (Tauri ou modo servidor)

export function hasTauri() {
  return Boolean(
    window.__TAURI__?.core?.invoke ||
    window.__TAURI__?.invoke ||
    window.__TAURI_INTERNALS__?.invoke
  );
}

// Comandos que não alteram registros; qualquer outro invalida o cache de get_all_records.
const KEEPS_RECORDS = /^(ping|scan_pendencias|qualis_preview|qualis_import|qualis_info|qualis_list|citescore_data|citescore_key_status|citescore_test_key|journal_metrics|banca_|biblio_data|discentes_report|export_lattes_|classify_diagnostics|get_|read_|select_|pick_|open_|reveal_|list_|preview_|inspect_|resolve_|find_|suggest_|extract_|extrair_|analyze_|pdf_|check_|compress_|backup_|create_backup|write_report|export_xlsx|set_setting|set_dropdown_options)/;
let allRecordsCache = null;

async function getAllRecordsCached() {
  if (!allRecordsCache) {
    allRecordsCache = invokeCommand("get_all_records").catch((e) => {
      allRecordsCache = null;
      throw e;
    });
  }
  return structuredClone(await allRecordsCache);
}

export async function invokeCommand(cmd, args = {}) {
  if (KEEPS_RECORDS.test(cmd)) return rawInvoke(cmd, args);
  allRecordsCache = null;
  try {
    return await rawInvoke(cmd, args);
  } finally {
    allRecordsCache = null; // uma leitura feita durante a gravação pode ter guardado dados antigos
  }
}

async function rawInvoke(cmd, args, options = undefined) {
  if (window.__TAURI__?.core?.invoke) {
    return await window.__TAURI__.core.invoke(cmd, args, options);
  } else if (window.__TAURI__?.invoke) {
    return await window.__TAURI__.invoke(cmd, args);
  } else if (window.__TAURI_INTERNALS__?.invoke) {
    return await window.__TAURI_INTERNALS__.invoke(cmd, args);
  }
  throw "A interface precisa do aplicativo ou do servidor para funcionar.";
}

export const api = {

  getRecords: (category, { search = null, year = null, tipo = null } = {}) =>
    invokeCommand("get_records", {
      category,
      search: search || null,
      year: year ? Number(year) : null,
      tipo: tipo || null,
    }),

  createRecord: (category, data, sourceFile = null, sourceFiles = null) =>
    invokeCommand("create_record", {
      category,
      data,
      sourceFile: sourceFile || null,
      source_file: sourceFile || null,
      sourceFiles: sourceFiles || null,
      source_files: sourceFiles || null,
    }),

  updateRecord: (category, id, data, newSourceFile = null, newSourceFiles = null) =>
    invokeCommand("update_record", {
      category,
      id: Number(id),
      data,
      newSourceFile: newSourceFile || null,
      new_source_file: newSourceFile || null,
      newSourceFiles: newSourceFiles || null,
      new_source_files: newSourceFiles || null,
    }),



  deleteRecord: (category, id, deleteFile = false) =>
    invokeCommand("delete_record", {
      category,
      id: Number(id),
      deleteFile: Boolean(deleteFile),
      delete_file: Boolean(deleteFile),
    }),

  batchUpdateRecords: (category, ids, data = {}) => {
    const ano = data.ano !== null && data.ano !== undefined && data.ano !== "" ? Number(data.ano) : null;
    const tipo = data.tipo !== null && data.tipo !== undefined && data.tipo !== "" ? String(data.tipo).trim() : null;
    const qualis = data.qualis !== null && data.qualis !== undefined && data.qualis !== "" ? String(data.qualis).trim() : null;
    return invokeCommand("batch_update_records", {
      category,
      ids: (ids || []).map(Number),
      ano,
      tipo,
      qualis,
      data,
    });
  },

  /** Desvincula os comprovantes (anexos e caminho principal) sem apagar os arquivos. */
  batchUnlinkAttachments: (category, ids) =>
    invokeCommand("batch_unlink_attachments", { category, ids: (ids || []).map(Number) }),

  batchDeleteRecords: (category, ids, deleteFiles = false) =>
    invokeCommand("batch_delete_records", {
      category,
      ids: (ids || []).map(Number),
      deleteFiles: Boolean(deleteFiles),
    }),

  getSubfolderMappings: (categoryGroup = null) =>
    invokeCommand("get_subfolder_mappings", {
      categoryGroup: categoryGroup || null,
      category_group: categoryGroup || null,
    }),

  addSubfolderMapping: (categoryGroup, description, folder) =>
    invokeCommand("add_subfolder_mapping", {
      categoryGroup,
      category_group: categoryGroup,
      description,
      folder,
    }),

  selectSourceFile: () => invokeCommand("select_source_file"),

  openFile: (relativePath) =>
    invokeCommand("open_file", {
      relativePath,
      relative_path: relativePath,
    }),

  revealInExplorer: (relativePath) =>
    invokeCommand("reveal_in_explorer", {
      relativePath,
      relative_path: relativePath,
    }),

  openFolder: (relativePath = "") =>
    invokeCommand("open_folder", {
      relativePath,
      relative_path: relativePath,
    }),

  getChangelog: () => invokeCommand("get_changelog"),
  getAppStats: () => invokeCommand("get_app_stats"),

  selectXmlFile: () => invokeCommand("select_xml_file"),
  previewLattesXml: (xmlPath = null) =>
    invokeCommand("preview_lattes_xml", { xmlPath: xmlPath || null }),
  // `conferidos`: itens já confrontados com o banco (Checagem Cruzada); entram mesmo se parecidos
  importLattesXml: (items, conferidos = false) => invokeCommand("import_lattes_xml", { items, conferidos }),
  updateSubfolderMapping: (id, description, folder) =>
    invokeCommand("update_subfolder_mapping", { id: Number(id), description, folder }),
  deleteSubfolderMapping: (id) => invokeCommand("delete_subfolder_mapping", { id: Number(id) }),
  getDropdownOptions: (field) => invokeCommand("get_dropdown_options", { field }),
  setDropdownOptions: (field, options) => invokeCommand("set_dropdown_options", { field, options }),
  getAllRecords: () => getAllRecordsCached(),

  // Visualizador interno
  resolveFilePath: (relativePath) => invokeCommand("resolve_file_path", { relativePath }),
  /** URL servível pelo asset protocol (null fora do Tauri). */
  fileUrl: (absPath) => window.__TAURI__?.core?.convertFileSrc?.(absPath) ?? null,

  // Relatório de comprovantes
  /** PDF escolhido pelo usuário (qualquer pasta), para renderizar páginas no OCR. */
  readPdfFile: async (path) => new Uint8Array(await invokeCommand("read_pdf_file", { path })),
  extrairPaginasPdf: (path, paginas) => invokeCommand("extrair_paginas_pdf", { path, paginas }),
  readFileBytes: async (relativePath) => new Uint8Array(await invokeCommand("read_file_bytes", { relativePath })),
  readSystemFont: async (name) => new Uint8Array(await invokeCommand("read_system_font", { name })),
  getLattesProfile: (xmlPath = null) => invokeCommand("get_lattes_profile", { xmlPath }),
  getAppVersion: () => invokeCommand("get_app_version"),
  /** Cadastro de usuário (obrigatório): { id_instalacao, cadastro, enviado, servidor }. */
  getCadastro: () => invokeCommand("get_cadastro"),
  getProfilePhoto: () => invokeCommand("get_profile_photo"),
  pickProfilePhoto: () => invokeCommand("pick_profile_photo"),
  removeProfilePhoto: () => invokeCommand("remove_profile_photo"),
  selectSavePath: (suggestedName, kind = "pdf") => invokeCommand("select_save_path", { suggestedName, kind }),
  /** Envia o PDF como corpo binário (sem JSON). */
  writeReport: (bytes) => invokeCommand("write_report", bytes),
  writePreviewTemp: (filename, bytes) =>
    hasTauri() ? rawInvoke("write_preview_temp", bytes, { headers: { "x-filename": filename } }) : Promise.resolve(null),
  compressPdf: async (bytes) => new Uint8Array(await invokeCommand("compress_pdf", bytes)),
  extractPdfMetadata: (path, online = true) => invokeCommand("extract_pdf_metadata", { path, online }),
  selectPdfFile: () => invokeCommand("select_source_file"),
  openDoi: (doi) => invokeCommand("open_doi", { doi }),
  resolveDoi: (doi, download = true) => invokeCommand("resolve_doi", { doi, download }),
  findDoiByTitle: (titulo) => invokeCommand("find_doi_by_title", { titulo }),
  extractRecordDoi: (category, id) => invokeCommand("extract_record_doi", { category, id }),
  extrairAutores: (ids, online = true) => invokeCommand("extrair_autores", { ids, online }),
  openUrl: (url) => invokeCommand("open_url", { url }),
  listCustomCategories: () => invokeCommand("list_custom_categories"),
  saveCustomCategory: (category) => invokeCommand("save_custom_category", { category }),
  deleteCustomCategory: (key, force = false) => invokeCommand("delete_custom_category", { key, force }),
  reorderCustomCategories: (keys) => invokeCommand("reorder_custom_categories", { keys }),
  previewFileRenames: () => invokeCommand("preview_file_renames"),
  applyFileRenames: (items) => invokeCommand("apply_file_renames", { items }),
  /** Reaponta vínculos quebrados por arquivos renomeados/movidos e remove anexos de registros excluídos. */
  repairFileLinks: () => invokeCommand("repair_file_links"),
  checkFiles: () => invokeCommand("check_files"),
  scanPendencias: () => invokeCommand("scan_pendencias"),
  pickQualisFile: () => invokeCommand("pick_qualis_file"),
  qualisImport: (path, area = null) => invokeCommand("qualis_import", { path, area }),
  qualisInfo: () => invokeCommand("qualis_info"),
  qualisList: () => invokeCommand("qualis_list"),
  qualisPreview: () => invokeCommand("qualis_preview"),
  citescoreKeyStatus: () => invokeCommand("citescore_key_status"),
  citescoreSetKey: (key) => invokeCommand("citescore_set_key", { key }),
  citescoreTestKey: (key = null) => invokeCommand("citescore_test_key", { key }),
  citescoreData: () => invokeCommand("citescore_data"),
  journalMetrics: () => invokeCommand("journal_metrics"),
  citescoreFetch: (todos = false) => invokeCommand("citescore_fetch", { todos }),
  onCitescoreProgress: async (fn) => (window.__TAURI__?.event?.listen ? window.__TAURI__.event.listen("citescore-progress", (e) => fn(e.payload)) : () => { }),
  qualisApply: (items) => invokeCommand("qualis_apply", { items }),
  fillIssnOpenalex: () => invokeCommand("fill_issn_openalex"),
  syncAutoresXml: (xmlPath = null) => invokeCommand("sync_autores_xml", { xmlPath }),
  biblioImport: (xmlPath = null) => invokeCommand("biblio_import", { xmlPath }),
  biblioData: () => invokeCommand("biblio_data"),
  biblioMerge: (chaves, destino) => invokeCommand("biblio_merge", { chaves, destino }),
  biblioUnmerge: (chave) => invokeCommand("biblio_unmerge", { chave }),
  discentesReport: () => invokeCommand("discentes_report"),
  classifyDiagnostics: () => invokeCommand("classify_diagnostics"),
  findSimilarRecords: (category, titulo, ano = null, excludeId = null) => invokeCommand("find_similar_records", { category, titulo, ano, excludeId }),
  clearMissingLinks: (items) => invokeCommand("clear_missing_links", { items }),
  scanRootFolders: () => invokeCommand("scan_root_folders"),
  removeAuditedFolders: (relPaths, removeMappings = false, deleteUnlinkedFiles = false) =>
    invokeCommand("remove_audited_folders", { relPaths, removeMappings, deleteUnlinkedFiles }),
  createMissingMappedFolders: (relPaths) => invokeCommand("create_missing_mapped_folders", { relPaths }),
  removeUnlinkedMappings: (mappingIds) => invokeCommand("remove_unlinked_mappings", { mappingIds }),
  deleteOrphanFiles: (relFiles) => invokeCommand("delete_orphan_files", { relFiles }),
  backupDatabase: () => invokeCommand("backup_database"),
  // backup completo / restauração
  backupEstimate: () => invokeCommand("backup_estimate"),
  pickBackupTarget: (includeFiles) => invokeCommand("pick_backup_target", { includeFiles }),
  createBackup: (path, includeFiles) => invokeCommand("create_backup", { path, includeFiles }),
  /** Pacote de inscrição em concurso: .zip com o banco e os comprovantes, com o nome do candidato. */
  exportInscricao: (path, pdfPath = null, metaJson = null) => invokeCommand("export_inscricao", { path, pdfPath, metaJson }),
  /** Banca avaliadora: escolhe pacotes, importa (extrai na pasta de dados), lê registros e remove. */
  pickPacotes: () => invokeCommand("pick_pacotes"),
  bancaImportar: (processo, path) => invokeCommand("banca_importar", { processo, path }),
  bancaRegistros: (processo, candidato) => invokeCommand("banca_registros", { processo, candidato }),
  bancaAlocacao: (processo, candidato) => invokeCommand("banca_alocacao", { processo, candidato }),
  bancaRemover: (processo, candidato = null) => invokeCommand("banca_remover", { processo, candidato }),
  bancaMetricas: (processo, candidatos) => invokeCommand("banca_metricas", { processo, candidatos }),
  bancaCitescoreFetch: (processo, candidatos, todos = false) => invokeCommand("banca_citescore_fetch", { processo, candidatos, todos }),
  bancaOpenalexRevistas: (issns) => invokeCommand("banca_openalex_revistas", { issns }),
  pickBackupFile: () => invokeCommand("pick_backup_file"),
  inspectBackup: (path) => invokeCommand("inspect_backup", { path }),
  restoreBackup: (path, restoreDb, restoreFiles, overwrite) => invokeCommand("restore_backup", { path, restoreDb, restoreFiles, overwrite }),
  /** Escuta o progresso do backup/restauração: fn({done,total,name}). Devolve a função para parar. */
  onBackupProgress: async (fn) => (window.__TAURI__?.event?.listen ? window.__TAURI__.event.listen("backup-progress", (e) => fn(e.payload)) : () => { }),
  // importação em lote
  pickFiles: () => invokeCommand("pick_files"),
  // documentos anexados aos baremas (portarias, planilhas...), em baremas/<id>/
  addBaremaDocuments: (baremaId) => invokeCommand("add_barema_documents", { baremaId }),
  removeBaremaDocument: (path) => invokeCommand("remove_barema_document", { path }),
  listFolderFiles: (path, recursive = true) => invokeCommand("list_folder_files", { path, recursive }),
  exportXlsx: (sheets) => invokeCommand("export_xlsx", { sheets }),
  analyzeDocument: (path, text = null) => invokeCommand("analyze_document", { path, text }),
  pdfScanImage: async (path) => new Uint8Array(await invokeCommand("pdf_scan_image", { path })),
  pdfRotation: (path) => invokeCommand("pdf_rotation", { path }),
  readImageFile: async (path) => new Uint8Array(await invokeCommand("read_image_file", { path })),
  getDataDirInfo: () => invokeCommand("get_data_dir_info"),
  pickFolder: (title) => invokeCommand("pick_folder", { title }),
  inspectDataDir: (path) => invokeCommand("inspect_data_dir", { path }),
  setDataDir: (path, copyDb) => invokeCommand("set_data_dir", { path, copyDb }),
  resetDataDir: () => invokeCommand("reset_data_dir"),
  suggestFileLinks: () => invokeCommand("suggest_file_links"),
  applyFileLinks: (links) => invokeCommand("apply_file_links", { links }),
  findDuplicateRecords: () => invokeCommand("find_duplicate_records"),
  // Vassoura de comprovantes & Time Machine
  scanVassoura: (externalDir) =>
    invokeCommand("scan_vassoura", { externalDir, external_dir: externalDir }),
  applyVassoura: (items, moveFiles = false) =>
    invokeCommand("apply_vassoura", { items, moveFiles: Boolean(moveFiles), move_files: Boolean(moveFiles) }),
  diffLattesXml: (xmlPathNew, xmlPathOld = null) =>
    invokeCommand("diff_lattes_xml", {
      xmlPathNew,
      xml_path_new: xmlPathNew,
      xmlPathOld: xmlPathOld || null,
      xml_path_old: xmlPathOld || null,
    }),
  exportLattesListar: (filtro) => invokeCommand("export_lattes_listar", { filtro }),
  exportLattesSalvar: (itens, xmlPath = null) =>
    invokeCommand("export_lattes_salvar", { itens, xmlPath, xml_path: xmlPath }),
  crossCheckLattesXml: (xmlPath) =>
    invokeCommand("cross_check_lattes_xml", {
      xmlPath,
      xml_path: xmlPath,
    }),
  syncOpenAlexMetrics: (updateCitations = true) =>
    invokeCommand("sync_openalex_metrics", {
      updateCitations: Boolean(updateCitations),
      update_citations: Boolean(updateCitations),
    }),
  syncOrcidWorks: (orcid) =>
    invokeCommand("sync_orcid_works", { orcid }),
  verifyBackupIntegrity: (path) => invokeCommand("verify_backup_integrity", { path }),

  // Google Scholar (SerpApi)
  getScholarConfig: () => invokeCommand("get_scholar_config"),
  saveScholarConfig: (authorId, apiKey) =>
    invokeCommand("save_scholar_config", {
      authorId,
      author_id: authorId,
      apiKey,
      api_key: apiKey,
    }),
  syncScholarCitations: (authorId = null, apiKey = null) =>
    invokeCommand("sync_scholar_citations", {
      authorId: authorId || null,
      author_id: authorId || null,
      apiKey: apiKey || null,
      api_key: apiKey || null,
    }),
  getUnmatchedScholarArticles: (forceRefresh = false) =>
    invokeCommand("get_unmatched_scholar_articles", {
      forceRefresh,
      force_refresh: forceRefresh,
    }),

  getSetting: (key) => invokeCommand("get_setting", { key }),
  setSetting: (key, value) => invokeCommand("set_setting", { key, value }),
};
