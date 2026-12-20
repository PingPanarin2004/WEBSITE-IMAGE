export async function passkey(options,register){
  if(!window.PublicKeyCredential||location.hostname!=='localhost')throw Error('localhost');
  const bytes=str=>Uint8Array.from(atob(str.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  const encode=buf=>btoa(Array.from(new Uint8Array(buf),n=>String.fromCharCode(n)).join(''));
  options.challenge=bytes(options.challenge);
  if(register)options.user.id=bytes(options.user.id);
  for(const key of [...(options.allowCredentials||[]),...(options.excludeCredentials||[])])key.id=bytes(key.id);
  const credential=await navigator.credentials[register?'create':'get']({publicKey:options});
  const {response,rawId}=credential;
  const data={clientDataJSON:encode(response.clientDataJSON),rawId:encode(rawId)};
  if(register)data.attestationObject=encode(response.attestationObject);
  else {
    data.authenticatorData=encode(response.authenticatorData);
    data.signature=encode(response.signature);
  }
  return data;
}
