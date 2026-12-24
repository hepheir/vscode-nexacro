import traverse from '@babel/traverse';
import {parseScriptAst} from './scripts';
export type ScriptHit={start:number;end:number;declaration:boolean};
export type ScriptBinding={name:string;hits:ScriptHit[];safe:boolean;conflicts:Set<string>;topLevel?:boolean};
// Babel의 lexical scope/binding을 사용합니다. 문자열 검색으로 식별자를 묶지 않습니다.
export function scriptBindings(code:string){
 const locals:ScriptBinding[]=[],members:ScriptBinding[]=[],blocked:ScriptHit[]=[];
 const ast=parseScriptAst(code),bindings=new Map<any,ScriptBinding>();let unsafe=false;
 traverse(ast,{
  Identifier(p){const binding=p.scope.getBinding(p.node.name);if(!binding)return;
   const write=(p.parent.type==='AssignmentExpression'&&p.key==='left')||(p.parent.type==='UpdateExpression'&&p.key==='argument');
   if(p.node!==binding.identifier&&!p.isReferencedIdentifier()&&!write)return;
   let group=bindings.get(binding);if(!group){group={name:p.node.name,hits:[],safe:true,conflicts:new Set()};group.topLevel=binding.scope.path.isProgram();bindings.set(binding,group);locals.push(group);}
   group.hits.push({start:p.node.start!,end:p.node.end!,declaration:p.node===binding.identifier});
   // 새 이름이 사용 위치의 다른 binding에 포획되거나 기존 binding을 가리지 않도록 거부합니다.
   for(let scope:any=p.scope;scope;scope=scope.parent)for(const name of Object.keys(scope.bindings))if(name!==group.name)group.conflicts.add(name);
   if(p.parent.type==='ObjectProperty'&&p.parent.shorthand)group.safe=false;
  },
  CallExpression(p){const callee=p.node.callee;if(callee.type==='Identifier'&&['eval','Function'].includes(callee.name))unsafe=true;if(callee.type==='MemberExpression'&&callee.object.type==='ThisExpression'&&callee.property.type==='Identifier'&&['lookup','lookupSetter','lookupGetter'].includes(callee.property.name))unsafe=true;},
  NewExpression(p){if(p.node.callee.type==='Identifier'&&p.node.callee.name==='Function')unsafe=true;},
  WithStatement(){unsafe=true;},
  ThisExpression(p){if(!(p.parentPath.isMemberExpression()&&p.key==='object'))unsafe=true;},
  MemberExpression(p){const x=p.node;if(x.object.type!=='ThisExpression'){let root:any=x.object;while(root?.type==='MemberExpression')root=root.object;if(root?.type==='ThisExpression')unsafe=true;return;}
   // Form this는 최상위와 this.member에 직접 할당된 함수 및 그 안의 arrow에서만 확정합니다.
   let owner=p.getFunctionParent();while(owner?.isArrowFunctionExpression())owner=owner.getFunctionParent();
   const formThis=!owner||(owner.parentPath?.isAssignmentExpression()&&owner.key==='right'&&owner.parentPath.node.left.type==='MemberExpression'&&owner.parentPath.node.left.object.type==='ThisExpression'&&!owner.parentPath.node.left.computed&&owner.parentPath.parentPath?.parentPath?.isProgram());
   if(!formThis||x.computed||x.property.type!=='Identifier'){unsafe=true;return;}
   const name=x.property.name;let group=members.find(g=>g.name===name);if(!group){group={name,hits:[],safe:true,conflicts:new Set()};members.push(group);}
   const declaration=!!(p.parentPath.isAssignmentExpression()&&p.key==='left'&&p.parentPath.node.operator==='='&&p.parentPath.parentPath?.parentPath?.isProgram());
   if(!declaration&&!(p.parentPath.isCallExpression()&&p.key==='callee'))unsafe=true;
   group.hits.push({start:x.property.start!,end:x.property.end!,declaration});
  }
 });
 // 미해결 식별자도 새 이름으로 포획하지 않도록 보호합니다.
 traverse(ast,{MemberExpression(p){let root:any=p.node;while(root?.type==='MemberExpression')root=root.object;if(root?.type!=='ThisExpression')return;let owner=p.getFunctionParent();while(owner?.isArrowFunctionExpression())owner=owner.getFunctionParent();const known=!owner||(owner.parentPath?.isAssignmentExpression()&&owner.key==='right'&&owner.parentPath.node.left.type==='MemberExpression'&&owner.parentPath.node.left.object.type==='ThisExpression'&&!owner.parentPath.node.left.computed&&owner.parentPath.parentPath?.parentPath?.isProgram());if(!known||p.node.computed)blocked.push({start:p.node.start!,end:p.node.end!,declaration:false});}});
 const free=new Set<string>(),unbound:{name:string;start:number;end:number}[]=[];traverse(ast,{ReferencedIdentifier(p){if(p.node.type==='Identifier'&&!p.scope.getBinding(p.node.name)){free.add(p.node.name);unbound.push({name:p.node.name,start:p.node.start!,end:p.node.end!});}}});
 for(const group of locals){group.safe&&=!unsafe;for(const name of free)if(name!==group.name)group.conflicts.add(name);}
 for(const group of members)group.safe&&=!unsafe;
 return {locals,members,unsafe,unbound,blocked};
}
