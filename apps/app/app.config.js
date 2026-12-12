// Configurazione dinamica: estende app.json con ciò che dipende dall'ambiente della build.
// google-services.json (Firebase, mai nel repo): su EAS arriva dalla variabile di tipo file GOOGLE_SERVICES_JSON
// (EAS la scrive su disco e mette il percorso nella variabile); in locale si usa il file accanto ad app.json.
// extra.profiloBuild: il nome del profilo di eas.json con cui EAS sta facendo la build (EAS_BUILD_PROFILE, impostata da
// EAS durante ogni build); in locale manca. L'app la legge con expo-constants per la proprietà `ambiente` degli eventi di
// analisi (docs/piano-di-traccia.md): `production` → produzione, tutto il resto → preview, bundle di sviluppo → sviluppo.
module.exports = ({ config }) => ({
  ...config,
  extra: { ...config.extra, profiloBuild: process.env.EAS_BUILD_PROFILE ?? null },
  android: {
    ...config.android,
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
  },
});
