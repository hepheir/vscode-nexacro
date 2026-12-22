import type {LogOutputChannel} from 'vscode';
// 예외 메시지에는 소스/경로/설정값이 포함될 수 있어 고정된 작업명만 기록합니다.
export function logged<T>(log:LogOutputChannel,operation:string,run:()=>T):T{
 try{return run();}catch(error){log.error(`${operation} failed`);throw error;}
}
