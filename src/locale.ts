export type Language = 'zh-Hant' | 'en';

export let language:Language = 'zh-Hant';
export const t = (zh:string,en:string) => language==='en'?en:zh;

export function setLanguage(next:Language) {
  language=next;
  document.documentElement.lang=next;
  document.title=t('晶體赤平投影 · 互動作圖教具','Stereographic Projection · Interactive Drawing');
}

export const objectName = (o:{name:string;englishName?:string}) => t(o.name,o.englishName??o.name);
