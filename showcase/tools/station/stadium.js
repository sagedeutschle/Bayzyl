// Only the public web page declares the standalone arena. The native and
// embedded stations keep their own navigation and their existing game IDs.
export const stadium=typeof window!=='undefined'&&window.parent===window
  &&window.document?.getElementById?.('station')?.hasAttribute('data-stadium');
export function playGravball(){
  if(stadium)location.assign('/arcade/gravball.html');
}
