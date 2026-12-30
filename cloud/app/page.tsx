import Team from './team';
import {chatGPTSignInPath,chatGPTSignOutPath} from './chatgpt-auth';
export default function Page(){return <Team signIn={chatGPTSignInPath('/?team=1')} signOut={chatGPTSignOutPath('/?team=1')}/>}
