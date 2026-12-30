export type Locale = 'id' | 'en';

export interface Translations {
  common: {
    closeEsc: string;
    close: string;
    reset: string;
    search: string;
    searching: string;
    download: string;
    downloading: string;
    inRack: string;
    addToRack: string;
    delete: string;
    empty: string;
    loading: string;
    on: string;
    off: string;
    active: string;
    back: string;
  };
  topbar: {
    online: string;
    offlinePc: string;
    readyLoad: string;
    rewind: string;
    rewindTitle: string;
    searchBtn: string;
    settingsBtn: string;
    settingsAria: string;
    fullscreenBtn: string;
    fullscreenExitBtn: string;
    themeSilver: string;
    themeDark: string;
    switchToLight: string;
    switchToDark: string;
    languageLabel: string;
    languageToggleAria: string;
    playlistBtn: string;
    updateAvailableChip: string;
  };
  boot: {
    ariaLabel: string;
    subtitle: string;
    tapeSpec: string;
    step1: string;
    step2: string;
    step3: string;
    skip: string;
  };
  stage: {
    emptyRackBadge: string;
    emptyTitle: string;
    emptyArtist: string;
    playing: string;
    paused: string;
    buffering: string;
    playBtn: string;
    pauseBtn: string;
    prevBtn: string;
    nextBtn: string;
    stopBtn: string;
    shuffleBtn: string;
    repeatBtn: string;
    muteBtn: string;
    unmuteBtn: string;
    seekAria: string;
    volumeAria: string;
    rackBtn: string;
    playlistBtn: string;
    mixtapeBtn: string;
    lyricsBtn: string;
    dspBtn: string;
    activePlaylistPrefix: string;
    clearQueueBtn: string;
    stageLyricsShow: string;
    stageLyricsHide: string;
    deck3d: string;
    deck2d: string;
    deckVideo: string;
    queueBtn: string;
    lyricsLabel: string;
    infoLabel: string;
    lyricsFetching: string;
    lyricsUnavailable: string;
    stageHint: string;
    stageEmptyHint: string;
    moreSearch: string;
    moreRack: string;
    spectrum: string;
    wave: string;
    streamMode: string;
    fftMode: string;
    scopeMode: string;
  };
  walkman3d: {
    aria: string;
    playLabel: string;
    stopLabel: string;
    prevLabel: string;
    nextLabel: string;
    ejectLabel: string;
    hoverPrefix: string;
    activePrompt: string;
    idlePrompt: string;
    resetViewTitle: string;
    inspectTitle: string;
    inspectBtn: string;
  };
  panels: {
    search: { eyebrow: string; title: string };
    playlist: { eyebrow: string; title: string };
    queue: { eyebrow: string; title: string };
    rack: { eyebrow: string; title: string };
    mixtape: { eyebrow: string; title: string };
    lyrics: { eyebrow: string; title: string };
    dsp: { eyebrow: string; title: string };
    settings: { eyebrow: string; title: string };
  };
  playlistPanel: {
    pasteSectionTitle: string;
    pasteFromClipboard: string;
    clipboardError: string;
    savedListHeading: string;
    emptyPlaylists: string;
    playAllBtn: string;
    copyLinkBtn: string;
    copiedBadge: string;
    saveToMixtapeBtn: string;
    tracksCountLabel: string;
    openShortcut: string;
    sourcePickerLabel: string;
    metrolistChooseBtn: string;
    metrolistHint: string;
    fileChooseBtn: string;
    fileHint: string;
    amazonHint: string;
    showAllTracks: string;
    showLessTracks: string;
  };
  searchPanel: {
    heading: string;
    downloadFormat: string;
    placeholder: string;
    searchLabel: string;
    loadingMsg: string;
    errorPrefix: string;
    emptyMsg: string;
    playlistHeading: string;
    modeLink: string;
    modeBulk: string;
    playlistPlaceholder: string;
    playlistAria: string;
    importBtn: string;
    importingBtn: string;
    bulkPlaceholder: string;
    bulkBtn: string;
    bulkMatchingBtn: string;
    recoHeading: string;
    recoGenre: string;
    recoMood: string;
    recoArtist: string;
    recoStudioTag: string;
    recoArtistPlaceholder: string;
    recoAddArtistBtn: string;
    recoBlendFavsBtn: string;
    recoArtistEmpty: string;
    recoLoading: string;
    recoEmpty: string;
    recoResultLabel: string;
    recoCloseBtn: string;
  };
  rackPanel: {
    heading: string;
    savedTab: string;
    downloadedTab: string;
    savedNote: string;
    downloadedNote: string;
    playAllBtn: string;
    offlineBadge: string;
    viewSpine: string;
    viewGrid: string;
    view3d: string;
    scanFolder: string;
    openFolder: string;
    importFile: string;
    activeShellLabel: string;
    customSkinBtn: string;
    emptyHtmlPrefix: string;
    emptyDownloadedHint: string;
    empty3dTitle: string;
    empty3dSub: string;
    rack3dCaption: string;
    inspect360: string;
    downloadTitle: string;
    deletePcTitle: string;
  };
  mixtapePanel: {
    heading: string;
    playAllBtn: string;
    exportJCard: string;
    titlePlaceholder: string;
    createBtn: string;
    emptyHint: string;
    sideEmpty: string;
    insertToSide: string;
    deleteMixtape: string;
    rackEmptyHint: string;
    minPerSide: string;
  };
  lyricsPanel: {
    eyebrow: string;
    selectPrompt: string;
    stageOn: string;
    stageOff: string;
    fetchBtn: string;
    fetchingBtn: string;
    importLrcBtn: string;
    stampOn: string;
    stampOff: string;
    cancelEdit: string;
    editText: string;
    editorPlaceholder: string;
    saveLrcBtn: string;
    noCassette: string;
    noLyricsMsg: string;
  };
  dspPanel: {
    streamNotice: string;
    ambientTitle: string;
    muteAll: string;
    rain: string;
    roomHum: string;
    vinylCrackle: string;
    eqTitle: string;
    resetFlat: string;
    warmth: string;
    stereoWidth: string;
    playbackRate: string;
    normalizeTitle: string;
    normalizeDesc: string;
    sleepTitle: string;
    sleepOff: string;
    sleepDisable: string;
    minutesSuffix: string;
  };
  settingsPanel: {
    desktopHeading: string;
    electronActive: string;
    localBrowserMode: string;
    downloadFolderLabel: string;
    languageTitle: string;
    themeBtnPrefix: string;
    themeSilverName: string;
    themeDarkName: string;
    openFolderBtn: string;
    rescanFolderBtn: string;
    replayIntroBtn: string;
    openRewindBtn: string;
    miniDeskletBtn: string;
    toolsHeading: string;
    ffmpegReady: string;
    ffmpegMissing: string;
    ytdlpReady: string;
    ytdlpMissing: string;
    ytdlpHint: string;
    updatesHeading: string;
    currentVersionLabel: string;
    latestVersionLabel: string;
    checkUpdateBtn: string;
    checkingUpdateBtn: string;
    upToDateBadge: string;
    updateReadyBadge: string;
    downloadInstallerBtn: string;
    downloadPortableBtn: string;
    openReleasePageBtn: string;
    updateCheckError: string;
    backupTitle: string;
    backupDesc: string;
    exportJsonBtn: string;
    importJsonBtn: string;
    downloadZipBtn: string;
    restoreZipBtn: string;
    zipExtracting: string;
    zipRestored: string;
    jsonRestored: string;
    roomTitle: string;
    wsActive: string;
    tabMode: string;
    disconnected: string;
    roomDesc: string;
    createRoomBtn: string;
    joinPlaceholder: string;
    joinBtn: string;
    activeCodeLabel: string;
    listenersSuffix: string;
    syncingLabel: string;
    copyCodeBtn: string;
    leaveRoomBtn: string;
  };
  inspectorModal: {
    eyebrowFront: string;
    eyebrowBack: string;
    emptyTitle: string;
    emptySub: string;
    dragHint: string;
    rotLeft: string;
    flipBack: string;
    flipFront: string;
    rotRight: string;
    resetHome: string;
    importCustomSkin: string;
  };
  wrappedModal: {
    eyebrowToday: string;
    eyebrowDefault: string;
    title: string;
    emptyTitle: string;
    emptyDesc: string;
    totalMin: string;
    totalPlays: string;
    uniqueTracks: string;
    favSkin: string;
    topTracks: string;
    topArtists: string;
    peakHour: string;
    exportPoster: string;
    resetHistory: string;
    playsUnit: string;
    minUnit: string;
    noneSkin: string;
  };
}

export const TRANSLATIONS: Record<Locale, Translations> = {
  id: {
    common: {
      closeEsc: 'Tutup (Esc)',
      close: 'Tutup',
      reset: 'Reset',
      search: 'Cari',
      searching: 'Mencari...',
      download: 'Unduh',
      downloading: 'Mengunduh...',
      inRack: 'Di Rak',
      addToRack: '+ Rak',
      delete: 'Hapus',
      empty: 'Kosong',
      loading: 'Memuat...',
      on: 'Nyala',
      off: 'Mati',
      active: 'Aktif',
      back: 'Kembali',
    },
    topbar: {
      online: 'ONLINE',
      offlinePc: 'OFFLINE PC',
      readyLoad: 'SIAP MUAT',
      rewind: 'Rewind 26 Des',
      rewindTitle: 'Lihat rekap ALUN Rewind edisi 26 Desember',
      searchBtn: 'Cari Lagu',
      settingsBtn: 'Pengaturan',
      settingsAria: 'Pengaturan & Cadangan Koleksi',
      fullscreenBtn: 'Layar Penuh',
      fullscreenExitBtn: 'Keluar Penuh',
      themeSilver: 'Silver',
      themeDark: 'Dark',
      switchToLight: 'Beralih ke bodi Walkman Silver terang',
      switchToDark: 'Beralih ke bodi Type-II Chrome gelap',
      languageLabel: 'Bahasa antarmuka',
      languageToggleAria: 'Ganti bahasa Indonesia / English',
      playlistBtn: 'Playlist',
      updateAvailableChip: 'Update',
    },
    boot: {
      ariaLabel: 'Inisialisasi Walkman ALUN TPS-L2',
      subtitle: 'STEREO CASSETTE ENGINE · DESKTOP',
      tapeSpec: 'ALUN STUDIO CrO2 · HIGH BIAS 70µs',
      step1: 'MENGHIDUPKAN KEPALA MAGNETIK & REEL...',
      step2: 'CLACK · MENGUNCI CAPSTAN & JEMBATAN ALUN...',
      step3: 'OPR AKTIF · DEK KASET SIAP',
      skip: 'Lewati Intro',
    },
    stage: {
      emptyRackBadge: 'RAK KOSONG · PILIH LAGU',
      emptyTitle: 'Belum Ada Kaset Dimuat',
      emptyArtist: 'Cari lagu studio atau impor playlist',
      playing: 'MEMUTAR',
      paused: 'JEDA',
      buffering: 'MEMUAT PITA...',
      playBtn: 'Putar lagu',
      pauseBtn: 'Jeda lagu',
      prevBtn: 'Lagu sebelumnya',
      nextBtn: 'Lagu berikutnya',
      stopBtn: 'Hentikan pemutaran',
      shuffleBtn: 'Acak antrean',
      repeatBtn: 'Ulangi',
      muteBtn: 'Bisukan suara',
      unmuteBtn: 'Nyalakan suara',
      seekAria: 'Posisi waktu lagu',
      volumeAria: 'Volume suara',
      rackBtn: 'Rak',
      playlistBtn: 'Playlist',
      mixtapeBtn: 'Mixtape',
      lyricsBtn: 'Lirik',
      dspBtn: 'DSP',
      activePlaylistPrefix: 'ANTREAN PLAYLIST:',
      clearQueueBtn: 'Kembali ke Rak',
      stageLyricsShow: 'Lirik Panggung',
      stageLyricsHide: 'Tutup Lirik Panggung',
      deck3d: 'Dek 3D',
      deck2d: 'Dek 2D',
      deckVideo: 'Video',
      queueBtn: 'Antrean',
      lyricsLabel: 'LIRIK',
      infoLabel: 'INFO',
      lyricsFetching: 'Menarik lirik sinkron otomatis dari LRCLIB...',
      lyricsUnavailable: 'Lirik belum tersedia untuk lagu ini.',
      stageHint: 'Klik tombol fisik di Walkman 3D atau buka Lirik J-Card.',
      stageEmptyHint:
        'Tekan Cari Lagu, tempel playlist Spotify/YouTube, atau seret MP3/FLAC ke jendela ini.',
      moreSearch: '+CARI',
      moreRack: '+RAK',
      spectrum: 'Spektrum',
      wave: 'Gelombang',
      streamMode: 'STEREO STREAM',
      fftMode: 'FFT SPECTRUM',
      scopeMode: 'OSCILLOSCOPE',
    },
    walkman3d: {
      aria: 'Walkman 3D TPS-L2 Interaktif. Klik tombol Play, Stop, Prev, Next atau Hotline langsung pada model 3D, atau seret untuk memutar.',
      playLabel: 'Putar / Jeda',
      stopLabel: 'Hentikan Pita',
      prevLabel: 'Trek Sebelumnya',
      nextLabel: 'Trek Berikutnya',
      ejectLabel: 'Inspeksi Kaset 3D (Hotline)',
      hoverPrefix: 'KLIK TOMBOL 3D:',
      activePrompt: 'PLAY ▸ AKTIF · KLIK TOMBOL 3D ATAU SERET',
      idlePrompt: 'WALKMAN 3D · KLIK TOMBOL ATAU SERET',
      resetViewTitle: 'Kembalikan posisi Walkman 3D (Home)',
      inspectTitle: 'Keluarkan kaset untuk inspeksi 360 derajat',
      inspectBtn: 'Inspeksi Kaset 3D',
    },
    panels: {
      search: { eyebrow: 'PENCARIAN & KATALOG', title: 'Cari Lagu & Saran Kaset' },
      playlist: { eyebrow: 'METROLIST · STREAMING · FILE', title: 'Impor & Putar Playlist' },
      queue: { eyebrow: 'ANTREAN PUTAR AKTIF', title: 'Up Next & Antrean Lagu' },
      rack: { eyebrow: 'KOLEKSI TERPISAH', title: 'Rak Tersimpan & Unduhan PC' },
      mixtape: { eyebrow: 'STUDIO MIXTAPE', title: 'Rakit Mixtape Side A / Side B' },
      lyrics: { eyebrow: 'J-CARD LINER NOTES', title: 'Lirik Sinkron Lagu' },
      dsp: { eyebrow: 'MESIN AUDIO', title: 'Equalizer DSP & Ambient Mixer' },
      settings: { eyebrow: 'SISTEM & UPDATE', title: 'Pengaturan, Update GitHub & Cadangan' },
    },
    playlistPanel: {
      pasteSectionTitle: 'Pilih Sumber Playlist atau Backup Metrolist',
      pasteFromClipboard: 'Tempel Clipboard',
      clipboardError: 'Clipboard kosong atau akses clipboard ditolak.',
      savedListHeading: 'Daftar Playlist Tersimpan',
      emptyPlaylists:
        'Belum ada playlist diimpor. Pilih sumber platform di atas, unggah backup Metrolist (.zip/.db), atau unggah file CSV/TSV/M3U/JSON.',
      playAllBtn: '▶ Putar Semua',
      copyLinkBtn: 'Salin Link',
      copiedBadge: 'Link Tersalin!',
      saveToMixtapeBtn: '+ Jadikan Mixtape',
      tracksCountLabel: 'lagu',
      openShortcut: 'Buka Hub Impor (Metrolist · Spotify · Apple · YT · File) →',
      sourcePickerLabel: 'Impor playlist dari layanan musik, file, atau backup Metrolist',
      metrolistChooseBtn: 'Pilih Backup Metrolist (.zip / .db)',
      metrolistHint:
        'Unggah atau seret file metrolist-backup-*.zip atau song.db di sini untuk menarik seluruh playlist & Lagu Disukai secara instan.',
      fileChooseBtn: 'Pilih File (CSV, TSV, M3U, M3U8, JSON)',
      fileHint:
        'Mendukung file ekspor Exportify, Soundiiz, TuneMyMusic, M3U/M3U8, TSV, atau tempel daftar lagu manual di bawah.',
      amazonHint:
        'Catatan: Amazon Music sering memblokir tautan otomatis tanpa login; jika gagal, ekspor ke CSV/M3U lalu unggah lewat menu File atau Teks.',
      showAllTracks: 'Lihat semua',
      showLessTracks: 'Ringkas',
    },
    searchPanel: {
      heading: 'Cari Lagu Studio Resmi',
      downloadFormat: 'Format Unduh:',
      placeholder: 'Cari judul lagu studio resmi (mis. Payung Teduh, Hindia)...',
      searchLabel: 'Cari lagu studio resmi atau artis dari katalog online',
      loadingMsg: 'Mencari dan memprioritaskan rilis studio resmi...',
      errorPrefix: 'Gagal memuat pencarian:',
      emptyMsg: 'Tidak ada lagu yang cocok untuk kueri tersebut.',
      playlistHeading: 'Impor Playlist (Metrolist · Spotify · Apple · YT · Deezer · File)',
      modeLink: 'Mode Link URL',
      modeBulk: 'Tempel CSV / Teks',
      playlistPlaceholder: 'Tempel link playlist YouTube atau Spotify (https://...)...',
      playlistAria: 'Tautan playlist YouTube atau Spotify',
      importBtn: 'Impor Playlist',
      importingBtn: 'Mengimpor...',
      bulkPlaceholder:
        'Tempel daftar lagu per baris atau ekspor CSV:\nPayung Teduh - Akad\nKhruangbin - August 10',
      bulkBtn: 'Cocokkan & Masukkan Rak',
      bulkMatchingBtn: 'Mencocokkan Lagu...',
      recoHeading: 'Saran Kaset Untukmu',
      recoGenre: 'Genre',
      recoMood: 'Kondisi',
      recoArtist: 'Penyanyi Favorit',
      recoStudioTag: 'Katalog Studio',
      recoArtistPlaceholder: 'Tambah penyanyi favorit (mis. NIKI, Tulus, Arctic Monkeys)...',
      recoAddArtistBtn: '+ Simpan & Cari',
      recoBlendFavsBtn: 'Racik Mix Semua Favorit',
      recoArtistEmpty: 'Putar lagu terlebih dahulu atau ketik nama penyanyi favorit di atas.',
      recoLoading: 'Meracik saran musik dari rilisan studio resmi...',
      recoEmpty: 'Belum ada rekomendasi yang cocok untuk pilihan ini.',
      recoResultLabel: 'REKOMENDASI:',
      recoCloseBtn: 'Tutup Saran',
    },
    rackPanel: {
      heading: 'Koleksi Kaset',
      savedTab: 'Tersimpan di Rak',
      downloadedTab: 'Unduhan PC (Music/ALUN)',
      savedNote: 'Daftar kaset yang Anda simpan di rak dan file audio drag-drop (dipisah dari unduhan PC agar tidak ganda).',
      downloadedNote: 'File audio offline MP3/M4A hasil unduhan langsung dari komputer Anda.',
      playAllBtn: '▶ Putar Semua',
      offlineBadge: 'OFFLINE ✓',
      viewSpine: 'Rak Spine',
      viewGrid: 'Grid Kaset',
      view3d: 'Rak 3D',
      scanFolder: 'Scan Folder PC',
      openFolder: 'Buka Folder',
      importFile: 'Impor File',
      activeShellLabel: 'CANGKANG KASET AKTIF:',
      customSkinBtn: '+ Skin Kustom',
      emptyHtmlPrefix:
        'Daftar kaset tersimpan masih kosong. Cari lagu atau impor file dari komputer.',
      emptyDownloadedHint:
        'Belum ada file di folder Music/ALUN. Tekan Unduh pada lagu di menu Cari Lagu.',
      empty3dTitle: 'Rak Kaset 3D masih kosong.',
      empty3dSub: 'Simpan atau unduh lagu terlebih dahulu untuk memajang kaset 3D di sini.',
      rack3dCaption: 'Klik kaset di rak 3D untuk memutar',
      inspect360: 'Inspeksi 360°',
      downloadTitle: 'Unduh ke Music/ALUN',
      deletePcTitle: 'Hapus file unduhan dari folder PC',
    },
    mixtapePanel: {
      heading: 'Rakit Mixtape (Side A / Side B)',
      playAllBtn: '▶ Putar Mixtape',
      exportJCard: 'Unduh J-Card PNG',
      titlePlaceholder: 'Judul Mixtape baru (mis. Hujan Malam)...',
      createBtn: '+ Buat Kaset',
      emptyHint:
        'Buat kaset mixtape pertamamu di atas, lalu susun urutan lagu untuk Side A dan Side B.',
      sideEmpty: 'masih kosong.',
      insertToSide: 'Masukkan ke Side',
      deleteMixtape: 'Hapus Mixtape',
      rackEmptyHint: 'Rak lagu kosong. Cari lagu atau impor playlist dulu.',
      minPerSide: 'mnt/sisi',
    },
    lyricsPanel: {
      eyebrow: 'BUKU SISIPAN KASET · J-CARD LINER NOTES',
      selectPrompt: 'Pilih atau putar kaset',
      stageOn: 'Lirik panggung: ON',
      stageOff: 'Tampilkan di panggung',
      fetchBtn: 'Tarik LRCLIB',
      fetchingBtn: 'Mencari...',
      importLrcBtn: 'Impor .lrc',
      stampOn: 'Stamp Aktif',
      stampOff: 'Stamp Waktu',
      cancelEdit: 'Batal Edit',
      editText: 'Edit Teks',
      editorPlaceholder: '[00:12.40] Tempel lirik format .lrc atau lirik baris per baris di sini...',
      saveLrcBtn: 'Simpan ke Sisipan Kaset',
      noCassette: 'Belum ada kaset di dek.',
      noLyricsMsg: 'Lirik belum dimuat. Klik Tarik LRCLIB, Impor .lrc, atau Edit Teks.',
    },
    dspPanel: {
      streamNotice:
        'Info Mode Stream: Untuk mengaktifkan 10-Band EQ & Crossfade pada lagu katalog, unduh trek di menu Cari Lagu agar diputar sebagai audio lokal PC.',
      ambientTitle: 'Ambient Studio Mixer (Lapis Suasana)',
      muteAll: 'Matikan Semua',
      rain: 'Hujan Teras Studio',
      roomHum: 'Dengung Ruang Tape',
      vinylCrackle: 'Krekling Pita / Vinil',
      eqTitle: 'Equalizer 10-Band (Audio PC/Lokal)',
      resetFlat: 'Reset Flat',
      warmth: 'Kehangatan Pita (LPF)',
      stereoWidth: 'Gema Ruang',
      playbackRate: 'Kecepatan Putar',
      normalizeTitle: 'Normalisasi Dinamika',
      normalizeDesc: 'Menahan lonjakan volume lewat kompresor Web Audio.',
      sleepTitle: 'Sleep Timer (Auto-Stop)',
      sleepOff: 'Mati',
      sleepDisable: 'Nonaktif',
      minutesSuffix: 'mnt',
    },
    settingsPanel: {
      desktopHeading: 'Tampilan & Aplikasi Desktop',
      electronActive: 'ELECTRON DESKTOP AKTIF',
      localBrowserMode: 'MODE BROWSER LOKAL',
      downloadFolderLabel: 'Folder unduhan musik offline:',
      languageTitle: 'Bahasa / Language:',
      themeBtnPrefix: 'Tema:',
      themeSilverName: 'Silver Terang',
      themeDarkName: 'Chrome Gelap',
      openFolderBtn: 'Buka Folder Music/ALUN',
      rescanFolderBtn: 'Scan Ulang Folder',
      replayIntroBtn: 'Putar Animasi Intro',
      openRewindBtn: 'Buka Rewind 26 Des',
      miniDeskletBtn: 'Mini Desklet Mengambang',
      toolsHeading: 'Komponen Audio Desktop',
      ffmpegReady: 'FFmpeg Audio Engine: Siap (Konversi MP3 & Cover Art)',
      ffmpegMissing: 'FFmpeg belum ditemukan di sistem.',
      ytdlpReady: 'yt-dlp Playlist & Audio Engine: Siap (Terpasang di Aplikasi)',
      ytdlpMissing: 'yt-dlp sistem belum terpasang; playlist YouTube tetap berjalan via InnerTube bawaan.',
      ytdlpHint: 'Opsional CLI sistem: winget install yt-dlp.yt-dlp',
      updatesHeading: 'Pembaruan Aplikasi (GitHub Releases)',
      currentVersionLabel: 'Versi terpasang:',
      latestVersionLabel: 'Rilis GitHub terbaru:',
      checkUpdateBtn: 'Periksa Update GitHub',
      checkingUpdateBtn: 'Memeriksa...',
      upToDateBadge: 'Sudah Terbaru',
      updateReadyBadge: 'Update Baru Tersedia',
      downloadInstallerBtn: 'Unduh Installer (.exe)',
      downloadPortableBtn: 'Unduh Portable (.exe)',
      openReleasePageBtn: 'Buka Halaman Rilis GitHub',
      updateCheckError: 'Gagal memeriksa rilis GitHub.',
      backupTitle: 'Cadangkan & Impor Koleksi Musik',
      backupDesc:
        'Simpan seluruh rak kaset, susunan mixtape, lirik .lrc, riwayat Rewind, serta arsip ZIP lagu offline PC agar aman dipindah ke perangkat lain.',
      exportJsonBtn: 'Cadangkan Koleksi (.alun.json)',
      importJsonBtn: 'Impor Koleksi (.alun.json)',
      downloadZipBtn: 'Unduh ZIP Audio PC',
      restoreZipBtn: 'Pulihkan ZIP Audio PC',
      zipExtracting: 'Mengekstrak arsip audio cadangan ke Music/ALUN...',
      zipRestored: 'Arsip dipulihkan:',
      jsonRestored: 'Koleksi berhasil dipulihkan dan digabungkan.',
      roomTitle: 'Ruang Dengar Bersama',
      wsActive: 'WS SERVER AKTIF',
      tabMode: 'MODE ANTAR-TAB',
      disconnected: 'BELUM TERHUBUNG',
      roomDesc:
        'Sinkronkan putar, jeda, posisi pita, dan kaset aktif antar tab atau komputer di jaringan yang sama.',
      createRoomBtn: 'Buat Ruang Baru',
      joinPlaceholder: 'KODE RUANG (mis. K7M2)',
      joinBtn: 'Gabung',
      activeCodeLabel: 'Kode Ruang Aktif',
      listenersSuffix: 'pendengar',
      syncingLabel: 'Sedang disinkronkan:',
      copyCodeBtn: 'Salin Kode',
      leaveRoomBtn: 'Keluar Ruang',
    },
    inspectorModal: {
      eyebrowFront: 'INSPEKSI 360 DERAJAT · SIDE A',
      eyebrowBack: 'INSPEKSI 360 DERAJAT · SISI BELAKANG',
      emptyTitle: 'Kaset Kosong',
      emptySub: 'Putar lagu lalu seret kaset untuk melihat depan & belakang.',
      dragHint: 'Seret 360° dengan mouse atau gunakan tombol panah keyboard · Home untuk reset',
      rotLeft: 'Putar Kiri 45°',
      flipBack: 'Balik Kaset (Side B)',
      flipFront: 'Lihat Side A (Depan)',
      rotRight: 'Putar Kanan 45°',
      resetHome: 'Reset (Home)',
      importCustomSkin: '+ Impor Skin SVG/PNG (Affinity/Cavalry)',
    },
    wrappedModal: {
      eyebrowToday: 'HARI INI 26 DESEMBER · EDISI KHUSUS',
      eyebrowDefault: 'EDISI 26 DESEMBER · REKAP AKTUAL',
      title: 'ALUN Rewind · Jejak Putar Kaset',
      emptyTitle: 'Belum ada riwayat putar yang terekam pada perangkat ini.',
      emptyDesc:
        'ALUN hanya menghitung pemutaran nyata tanpa angka buatan. Putar lagu di Walkman, dan setiap tanggal 26 Desember rekap lengkap tahunanmu akan muncul di sini secara otomatis.',
      totalMin: 'Total Menit',
      totalPlays: 'Putar Lagu',
      uniqueTracks: 'Judul Unik',
      favSkin: 'Skin Favorit',
      topTracks: 'Lagu Teratas',
      topArtists: 'Artis & Kebiasaan',
      peakHour: 'Jam paling sering memutar:',
      exportPoster: 'Unduh Kartu Rewind (PNG)',
      resetHistory: 'Reset Riwayat',
      playsUnit: 'putar',
      minUnit: 'mnt',
      noneSkin: 'Belum ada',
    },
  },
  en: {
    common: {
      closeEsc: 'Close (Esc)',
      close: 'Close',
      reset: 'Reset',
      search: 'Search',
      searching: 'Searching...',
      download: 'Download',
      downloading: 'Downloading...',
      inRack: 'In Rack',
      addToRack: '+ Rack',
      delete: 'Remove',
      empty: 'Empty',
      loading: 'Loading...',
      on: 'On',
      off: 'Off',
      active: 'Active',
      back: 'Back',
    },
    topbar: {
      online: 'ONLINE',
      offlinePc: 'LOCAL PC',
      readyLoad: 'DECK READY',
      rewind: 'Dec 26 Rewind',
      rewindTitle: 'Open your December 26 ALUN Rewind summary',
      searchBtn: 'Find Music',
      settingsBtn: 'Settings',
      settingsAria: 'Settings & Library Backup',
      fullscreenBtn: 'Fullscreen',
      fullscreenExitBtn: 'Exit Full',
      themeSilver: 'Silver',
      themeDark: 'Dark',
      switchToLight: 'Switch to bright Silver Walkman finish',
      switchToDark: 'Switch to dark Type-II Chrome finish',
      languageLabel: 'Interface language',
      languageToggleAria: 'Switch language English / Indonesian',
      playlistBtn: 'Playlist',
      updateAvailableChip: 'Update',
    },
    boot: {
      ariaLabel: 'Initializing ALUN TPS-L2 Walkman',
      subtitle: 'STEREO CASSETTE ENGINE · DESKTOP',
      tapeSpec: 'ALUN STUDIO CrO2 · HIGH BIAS 70µs',
      step1: 'ENGAGING MAGNETIC HEAD & DUAL REELS...',
      step2: 'CLACK · LOCKING CAPSTAN & ALUN BRIDGE...',
      step3: 'OPR ACTIVE · CASSETTE DECK READY',
      skip: 'Skip Intro',
    },
    stage: {
      emptyRackBadge: 'EMPTY RACK · PICK A TRACK',
      emptyTitle: 'No Cassette Loaded',
      emptyArtist: 'Search studio tracks or import a playlist',
      playing: 'PLAYING',
      paused: 'PAUSED',
      buffering: 'LOADING TAPE...',
      playBtn: 'Play track',
      pauseBtn: 'Pause track',
      prevBtn: 'Previous track',
      nextBtn: 'Next track',
      stopBtn: 'Stop playback',
      shuffleBtn: 'Toggle shuffle',
      repeatBtn: 'Repeat mode',
      muteBtn: 'Mute audio',
      unmuteBtn: 'Unmute audio',
      seekAria: 'Track playback position',
      volumeAria: 'Master volume',
      rackBtn: 'Rack',
      playlistBtn: 'Playlists',
      mixtapeBtn: 'Mixtape',
      lyricsBtn: 'Lyrics',
      dspBtn: 'DSP',
      activePlaylistPrefix: 'PLAYLIST QUEUE:',
      clearQueueBtn: 'Exit Queue',
      stageLyricsShow: 'Stage Lyrics',
      stageLyricsHide: 'Hide Stage Lyrics',
      deck3d: '3D Deck',
      deck2d: '2D Deck',
      deckVideo: 'Video',
      queueBtn: 'Queue',
      lyricsLabel: 'LYRICS',
      infoLabel: 'INFO',
      lyricsFetching: 'Fetching synced lyrics from LRCLIB...',
      lyricsUnavailable: 'Synced lyrics are not available for this track yet.',
      stageHint: 'Press physical buttons on the 3D Walkman or open J-Card Lyrics.',
      stageEmptyHint:
        'Click Find Music, paste a Spotify/YouTube playlist link, or drop MP3/FLAC files here.',
      moreSearch: '+FIND',
      moreRack: '+RACK',
      spectrum: 'Spectrum',
      wave: 'Waveform',
      streamMode: 'STEREO STREAM',
      fftMode: 'FFT SPECTRUM',
      scopeMode: 'OSCILLOSCOPE',
    },
    walkman3d: {
      aria: 'Interactive 3D TPS-L2 Walkman. Click Play, Stop, Prev, Next, or Hotline keys on the 3D chassis, or drag to orbit.',
      playLabel: 'Play / Pause',
      stopLabel: 'Stop Tape',
      prevLabel: 'Previous Track',
      nextLabel: 'Next Track',
      ejectLabel: '3D Cassette Inspection (Hotline)',
      hoverPrefix: 'CLICK 3D KEY:',
      activePrompt: 'PLAY ▸ ACTIVE · CLICK 3D KEYS OR DRAG',
      idlePrompt: '3D WALKMAN · CLICK KEYS OR DRAG',
      resetViewTitle: 'Reset 3D Walkman view (Home)',
      inspectTitle: 'Eject cassette for 360 degree inspection',
      inspectBtn: 'Inspect 3D Tape',
    },
    panels: {
      search: { eyebrow: 'DISCOVERY & CATALOG', title: 'Find Music & Picks' },
      playlist: { eyebrow: 'METROLIST · STREAMING · FILES', title: 'Playlist Import & Player' },
      queue: { eyebrow: 'ACTIVE PLAYBACK QUEUE', title: 'Up Next Queue Manager' },
      rack: { eyebrow: 'SEPARATED LIBRARY', title: 'Saved Rack & PC Downloads' },
      mixtape: { eyebrow: 'MIXTAPE STUDIO', title: 'Build Side A / Side B Mixtape' },
      lyrics: { eyebrow: 'J-CARD LINER NOTES', title: 'Synced Track Lyrics' },
      dsp: { eyebrow: 'AUDIO ENGINE', title: 'DSP Equalizer & Ambient Mixer' },
      settings: { eyebrow: 'SYSTEM & UPDATES', title: 'Settings, GitHub Updates & Backup' },
    },
    playlistPanel: {
      pasteSectionTitle: 'Choose Playlist Source or Metrolist Backup',
      pasteFromClipboard: 'Paste Clipboard',
      clipboardError: 'Clipboard is empty or blocked.',
      savedListHeading: 'Imported Playlists',
      emptyPlaylists:
        'No imported playlists yet. Choose a platform above, upload a Metrolist backup (.zip/.db), or load a CSV/TSV/M3U/JSON file.',
      playAllBtn: '▶ Play All',
      copyLinkBtn: 'Copy Link',
      copiedBadge: 'Copied!',
      saveToMixtapeBtn: '+ Create Mixtape',
      tracksCountLabel: 'tracks',
      openShortcut: 'Open Multi-Source Hub (Metrolist · Spotify · Apple · YT · File) →',
      sourcePickerLabel: 'Import playlists from music services, local files, or Metrolist backups',
      metrolistChooseBtn: 'Select Metrolist Backup (.zip / .db)',
      metrolistHint:
        'Upload or drop your metrolist-backup-*.zip or song.db file here to extract every playlist and Liked Songs locally in one click.',
      fileChooseBtn: 'Select File (CSV, TSV, M3U, M3U8, JSON)',
      fileHint:
        'Supports CSV, TSV, M3U/M3U8, JSON exports from Soundiiz, TuneMyMusic, or Exportify, or paste track lines below.',
      amazonHint:
        'Note: Amazon Music often blocks unauthenticated playlist links. If blocked, export as CSV/M3U and load it via File or Text.',
      showAllTracks: 'Show all',
      showLessTracks: 'Collapse',
    },
    searchPanel: {
      heading: 'Search Official Studio Tracks',
      downloadFormat: 'Save Format:',
      placeholder: 'Search official studio song or artist (e.g. Khruangbin, NIKI)...',
      searchLabel: 'Search official studio songs or artists',
      loadingMsg: 'Searching and ranking official studio releases...',
      errorPrefix: 'Search failed:',
      emptyMsg: 'No tracks matched that query.',
      playlistHeading: 'Import Playlist (Metrolist · Spotify · Apple · YT · File)',
      modeLink: 'URL Link Mode',
      modeBulk: 'Paste CSV / Text',
      playlistPlaceholder: 'Paste a public YouTube or Spotify playlist link (https://...)...',
      playlistAria: 'YouTube or Spotify playlist link',
      importBtn: 'Import Playlist',
      importingBtn: 'Importing...',
      bulkPlaceholder:
        'Paste one track per line or CSV lines:\nPayung Teduh - Akad\nKhruangbin - August 10',
      bulkBtn: 'Match & Add to Rack',
      bulkMatchingBtn: 'Matching Tracks...',
      recoHeading: 'Curated Cassette Picks',
      recoGenre: 'Genre',
      recoMood: 'Mood',
      recoArtist: 'Favorite Artists',
      recoStudioTag: 'Studio Catalog',
      recoArtistPlaceholder: 'Add favorite artist (e.g. NIKI, Tulus, Arctic Monkeys)...',
      recoAddArtistBtn: '+ Save & Search',
      recoBlendFavsBtn: 'Blend All Favorites',
      recoArtistEmpty: 'Play a track first or add a favorite artist above.',
      recoLoading: 'Pulling studio picks for this selection...',
      recoEmpty: 'No matching recommendations found for this pick.',
      recoResultLabel: 'RECOMMENDATIONS:',
      recoCloseBtn: 'Clear Picks',
    },
    rackPanel: {
      heading: 'Cassette Collection',
      savedTab: 'Saved Rack',
      downloadedTab: 'PC Downloads (Music/ALUN)',
      savedNote: 'Tracks saved to your rack and dropped local files, kept separate from PC downloads to avoid duplicates.',
      downloadedNote: 'Offline MP3/M4A files saved directly in your Music/ALUN folder.',
      playAllBtn: '▶ Play All',
      offlineBadge: 'OFFLINE ✓',
      viewSpine: 'Spine Rack',
      viewGrid: 'Tape Grid',
      view3d: '3D Shelf',
      scanFolder: 'Scan PC Folder',
      openFolder: 'Open Folder',
      importFile: 'Import Files',
      activeShellLabel: 'ACTIVE CASSETTE SHELL:',
      customSkinBtn: '+ Custom Skin',
      emptyHtmlPrefix:
        'Your saved rack is empty. Search catalog tracks or drop audio files here.',
      emptyDownloadedHint:
        'No offline files in Music/ALUN yet. Click Download on any song in Find Music.',
      empty3dTitle: 'Your 3D Cassette Shelf is empty.',
      empty3dSub: 'Save or download tracks first to display 3D cassettes here.',
      rack3dCaption: 'Click a cassette on the 3D shelf to play',
      inspect360: '360° Inspect',
      downloadTitle: 'Download to Music/ALUN',
      deletePcTitle: 'Delete downloaded file from PC folder',
    },
    mixtapePanel: {
      heading: 'Mixtape Builder (Side A / Side B)',
      playAllBtn: '▶ Play Mixtape',
      exportJCard: 'Export J-Card PNG',
      titlePlaceholder: 'New mixtape title (e.g. Late Rain)...',
      createBtn: '+ New Tape',
      emptyHint:
        'Create your first mixtape above, then arrange tracks onto Side A and Side B.',
      sideEmpty: 'is still empty.',
      insertToSide: 'Add to Side',
      deleteMixtape: 'Delete Mixtape',
      rackEmptyHint: 'Rack is empty. Search tracks or import a playlist first.',
      minPerSide: 'min/side',
    },
    lyricsPanel: {
      eyebrow: 'CASSETTE INLAY · J-CARD LINER NOTES',
      selectPrompt: 'Pick or play a cassette',
      stageOn: 'Stage lyrics: ON',
      stageOff: 'Show on Stage',
      fetchBtn: 'Fetch LRCLIB',
      fetchingBtn: 'Fetching...',
      importLrcBtn: 'Import .lrc',
      stampOn: 'Timestamping',
      stampOff: 'Stamp Time',
      cancelEdit: 'Cancel Edit',
      editText: 'Edit Text',
      editorPlaceholder: '[00:12.40] Paste .lrc timestamps or plain lyrics line by line...',
      saveLrcBtn: 'Save to Cassette Inlay',
      noCassette: 'No cassette loaded in deck.',
      noLyricsMsg: 'No lyrics loaded yet. Click Fetch LRCLIB, Import .lrc, or Edit Text.',
    },
    dspPanel: {
      streamNotice:
        'Stream Mode Note: Download a catalog track in Find Music to unlock full Web Audio 10-Band EQ & Crossfade offline.',
      ambientTitle: 'Ambient Studio Mixer',
      muteAll: 'Mute All',
      rain: 'Studio Rain',
      roomHum: 'Tape Room Hum',
      vinylCrackle: 'Vinyl / Tape Crackle',
      eqTitle: '10-Band Equalizer (Local Audio)',
      resetFlat: 'Reset Flat',
      warmth: 'Tape Warmth (LPF)',
      stereoWidth: 'Room Ambience',
      playbackRate: 'Playback Speed',
      normalizeTitle: 'Dynamics Normalization',
      normalizeDesc: 'Tames volume spikes with a Web Audio compressor.',
      sleepTitle: 'Sleep Timer (Auto-Stop)',
      sleepOff: 'Off',
      sleepDisable: 'Disable',
      minutesSuffix: 'min',
    },
    settingsPanel: {
      desktopHeading: 'Appearance & Desktop App',
      electronActive: 'ELECTRON DESKTOP ACTIVE',
      localBrowserMode: 'LOCAL BROWSER MODE',
      downloadFolderLabel: 'Offline music download folder:',
      languageTitle: 'Language / Bahasa:',
      themeBtnPrefix: 'Theme:',
      themeSilverName: 'Bright Silver',
      themeDarkName: 'Dark Chrome',
      openFolderBtn: 'Open Music/ALUN Folder',
      rescanFolderBtn: 'Rescan Folder',
      replayIntroBtn: 'Replay Intro Animation',
      openRewindBtn: 'Open Dec 26 Rewind',
      miniDeskletBtn: 'Floating Mini Desklet',
      toolsHeading: 'Desktop Audio Components',
      ffmpegReady: 'FFmpeg Audio Engine: Ready (MP3 conversion & cover art)',
      ffmpegMissing: 'FFmpeg was not detected on this laptop.',
      ytdlpReady: 'yt-dlp Playlist & Audio Engine: Ready (Bundled in App)',
      ytdlpMissing: 'System yt-dlp not found; YouTube playlists still resolve via built-in InnerTube.',
      ytdlpHint: 'Optional system CLI: winget install yt-dlp.yt-dlp',
      updatesHeading: 'App Updates (GitHub Releases)',
      currentVersionLabel: 'Installed version:',
      latestVersionLabel: 'Latest GitHub release:',
      checkUpdateBtn: 'Check GitHub Updates',
      checkingUpdateBtn: 'Checking...',
      upToDateBadge: 'Up to Date',
      updateReadyBadge: 'Update Available',
      downloadInstallerBtn: 'Download Installer (.exe)',
      downloadPortableBtn: 'Download Portable (.exe)',
      openReleasePageBtn: 'Open GitHub Release Page',
      updateCheckError: 'Failed to check GitHub releases.',
      backupTitle: 'Backup & Restore Music Library',
      backupDesc:
        'Export your cassette rack, mixtape layouts, .lrc lyrics, Rewind stats, and offline PC audio ZIP archive for safe transfer across laptops.',
      exportJsonBtn: 'Backup Library (.alun.json)',
      importJsonBtn: 'Import Library (.alun.json)',
      downloadZipBtn: 'Download PC Audio ZIP',
      restoreZipBtn: 'Restore PC Audio ZIP',
      zipExtracting: 'Extracting backup audio archive into Music/ALUN...',
      zipRestored: 'Archive restored:',
      jsonRestored: 'Collection backup restored and merged.',
      roomTitle: 'Listen Together Room',
      wsActive: 'WS SERVER ACTIVE',
      tabMode: 'CROSS-TAB MODE',
      disconnected: 'DISCONNECTED',
      roomDesc:
        'Sync play, pause, tape position, and loaded cassette across browser tabs or laptops on the same network.',
      createRoomBtn: 'Create Room',
      joinPlaceholder: 'ROOM CODE (e.g. K7M2)',
      joinBtn: 'Join',
      activeCodeLabel: 'Active Room Code',
      listenersSuffix: 'listeners',
      syncingLabel: 'Now syncing:',
      copyCodeBtn: 'Copy Code',
      leaveRoomBtn: 'Leave Room',
    },
    inspectorModal: {
      eyebrowFront: '360 DEGREE INSPECTION · SIDE A',
      eyebrowBack: '360 DEGREE INSPECTION · BACK SIDE',
      emptyTitle: 'Empty Cassette',
      emptySub: 'Load a track and drag to inspect front and back.',
      dragHint: 'Drag 360° with mouse or use keyboard arrows · Home to reset',
      rotLeft: 'Rotate Left 45°',
      flipBack: 'Flip Cassette (Side B)',
      flipFront: 'View Side A (Front)',
      rotRight: 'Rotate Right 45°',
      resetHome: 'Reset (Home)',
      importCustomSkin: '+ Import Custom SVG/PNG Skin',
    },
    wrappedModal: {
      eyebrowToday: 'TODAY DECEMBER 26 · SPECIAL EDITION',
      eyebrowDefault: 'DECEMBER 26 EDITION · ACTUAL STATS',
      title: 'ALUN Rewind · Cassette Listening Summary',
      emptyTitle: 'No listening history recorded on this device yet.',
      emptyDesc:
        'ALUN counts only real playback with zero fabricated stats. Play tracks in your Walkman, and every December 26 your annual summary unlocks automatically here.',
      totalMin: 'Total Minutes',
      totalPlays: 'Total Plays',
      uniqueTracks: 'Unique Tracks',
      favSkin: 'Favorite Skin',
      topTracks: 'Top Tracks',
      topArtists: 'Top Artists & Habits',
      peakHour: 'Peak listening hour:',
      exportPoster: 'Download Rewind Card (PNG)',
      resetHistory: 'Reset History',
      playsUnit: 'plays',
      minUnit: 'min',
      noneSkin: 'None yet',
    },
  },
};
