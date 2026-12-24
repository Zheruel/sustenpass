import {greenhouse} from './roof.js'
import {mirrors} from './mirrors.js'
import {engineLid} from './deck.js'
import {rearEnd} from './rear.js'
import {wing} from './wing.js'
import {diffuser} from './diffuser.js'
import {identifiers,insignia} from './identity.js'
import {assembly} from './curves.js'
import {sidePanels} from './flanks.js'
import {frontDeck} from './bonnet.js'
import {bumper} from './front.js'
import {springs} from './upright.js'

export function coachwork(p,g,ext,stage){
 const {panel,glass,finish}=assembly()
 sidePanels(panel,glass)
 springs(panel)
 frontDeck(panel)
 bumper(panel,glass)
 greenhouse(panel,glass)
 mirrors(panel)
 engineLid(panel,glass)
 rearEnd(panel,glass)
 wing(panel)
 diffuser(panel)
 identifiers(panel)
 if(ext)insignia(ext,stage)
 finish(p,g)
}
