const appJson = require('./app.json');

module.exports = () => {
  const expo = appJson.expo;
  const projectId = (process.env.EXPO_PUBLIC_EAS_PROJECT_ID || '').trim();

  return {
    ...expo,
    extra: {
      ...(expo.extra ?? {}),
      eas: {
        ...(expo.extra?.eas ?? {}),
        ...(projectId ? { projectId } : {}),
      },
    },
  };
};
