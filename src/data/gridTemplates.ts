export interface GridTemplate {
  id: string;
  title: string;
  titleZh: string;
  category: string;
  description: string;
  basePrompt: string;
  panels: {
    panel_number: number;
    scene_description: string;
    image_prompt: string;
  }[];
}

// 分类：都市夜景 / 自然野外 / 猎奇恐怖 / 凌羞露出 / 角色扮演 / 运动健身 / 著名景点
const RAW_GRID_TEMPLATES: GridTemplate[] = [
  // ═══════════════════════════════════════════════════════════════════════════
  // 分类：都市夜景（10个）
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'subway_rain',
    title: 'Rainy Night Empty Subway',
    titleZh: '雨夜空旷地铁车厢',
    category: '都市夜景',
    description: '雨夜空旷地铁车厢内的激情剧情，从相遇到高潮的完整9格分镜',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty late-night subway car, cool fluorescent lighting, rain-streaked windows, dark tunnel outside, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人身穿黑色风衣和深色牛仔裤站在车厢内扶着头顶横杆，男人身穿皮夹克和黑裤从身后靠近', image_prompt: 'Vertical full-body front wide establishing shot, woman in black trench coat and dark jeans holding overhead rail, man in leather jacket and black pants approaches from behind' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 亲吻】男人俯身亲吻她风衣领子下方的脖颈，她闭上眼睛，两人全身着装完整', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man leans in and kisses her neck over the coat collar, her eyes close, both fully clothed' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 深吻】两人靠在金属立柱上深情拥吻，他的双手放在她风衣腰部的位置', image_prompt: 'Vertical side profile low-angle medium shot, deep clothed kiss against the metal pole, his hands on her waist over the trench coat' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩拨】男人将她压在立柱上，手伸入风衣下方但衣服仍然完整穿着', image_prompt: 'Vertical three-quarter rear low-angle wide shot, man presses her against the pole, hands sliding under her coat but clothes still fully on' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】女人坐在座椅边缘，牛仔裤拉到大腿处，男人跪着进入她的坐姿体位', image_prompt: 'Vertical overhead bird\'s-eye wide shot, woman sitting on the edge of a seat, jeans pulled down to thighs, man kneeling and entering her in seated penetration' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 缠绵】女人双腿缠绕他的腰部，男人抓着扶手继续深入，坐姿性爱继续', image_prompt: 'Vertical side medium low-angle shot, woman legs wrapped around his waist, man thrusting while gripping the handrail, seated sex continuing' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 后入】女人转身抓着座椅靠背，男人从身后站姿后入式', image_prompt: 'Vertical over-the-shoulder wide shot, woman turned and gripping the seat back, man taking her from behind in standing doggy against the seats' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她面部和他在她腰部的手部大特写，节奏激烈', image_prompt: 'Vertical three-quarter front medium wide shot, her face and his hand gripping her hip, intense rhythm' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 高潮】男人拔出射精到她下腹部和阴阜上方，白色精液清晰可见，两人仍半着装', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower abdomen and the top of her pubic area, thick white cum clearly visible, both still partially clothed' },
    ]
  },
  {
    id: 'night_bus',
    title: 'Late Night Empty Bus Backseat',
    titleZh: '深夜空公交车后座',
    category: '都市夜景',
    description: '深夜空公交车后座上的激情剧情，从相遇到高潮的完整9格分镜',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, nearly empty night bus, warm yellow interior lights, rain-blurred city lights through windows, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人和男人并肩坐在后排，她穿米色针织毛衣和黑裙，他穿深色帽衫和牛仔裤', image_prompt: 'Vertical full-body front wide establishing shot, woman and man sitting side by side on the back seat, she wears a beige knit sweater and black skirt, he wears a dark hoodie and jeans' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 亲吻】男人侧身亲吻她耳朵，手放在她裙子上方的膝盖上', image_prompt: 'Vertical three-quarter rear high-angle wide shot, , man leans over and kisses her ear, hand resting on her knee over the skirt' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 深吻】两人深情拥吻，他的手滑入裙下但内裤仍在', image_prompt: 'Vertical side profile low-angle medium shot, deep clothed kiss, his hand sliding up her thigh under the skirt but underwear still on' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩拨】女人跨坐到他身上面对着他，仍穿着毛衣和裙子，缓慢摩擦', image_prompt: 'Vertical three-quarter rear low-angle wide shot, woman climbs onto his lap facing him, still wearing sweater and skirt, slow clothed grinding' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】裙子撩起内裤拨到一边，女上位骑乘体位在后排座椅上进行', image_prompt: 'Vertical overhead bird\'s-eye wide shot, skirt lifted and underwear pushed aside, woman riding him in classic cowgirl on the back seat' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 反向】女人转身反向女上位，双手放在他膝盖上，车外城市灯光飞逝', image_prompt: 'Vertical side medium low-angle shot, woman turns around into reverse cowgirl, hands on his knees, bouncing while city lights streak past' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 后入】女人俯身抓着前方座椅，男人从身后后入式', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent forward gripping the seat in front, man thrusting from behind in doggy over the seat' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她弓起的背部和他在她腰部的双手大特写', image_prompt: 'Vertical three-quarter front medium wide shot, her arched back and his hands on her waist' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 高潮】男人拔出射精到下背部和臀部曲线，精液在黄色灯光下流淌', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and the curve of her buttocks, cum dripping under the yellow bus light' },
    ]
  },
  {
    id: 'hotel_neon_rain',
    title: 'Rainy Night Neon Hotel',
    titleZh: '雨夜霓虹酒店重逢',
    category: '都市夜景',
    description: '雨夜霓虹酒店内的激情剧情，从相遇到高潮的完整9格分镜',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, luxury hotel room at rainy night, large floor-to-ceiling window with neon city lights outside, heavy rain streaks on glass, warm indoor lamp mixed with cool blue neon glow, wet reflections, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人身穿黑色风衣站在酒店窗边，窗外大雨倾盆，男人从身后走进房间', image_prompt: 'Vertical full-body front wide establishing shot, woman in black trench coat standing by hotel window, rain pouring outside, man enters room behind her' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 转身】女人转身，男人将她拉入怀中深吻，风衣仍未脱', image_prompt: 'Vertical three-quarter rear high-angle wide shot, woman turns, man pulls her into deep kiss, trench coat still on' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 解衣】男人解开风衣纽扣，亲吻她脖子，风衣半敞', image_prompt: 'Vertical side profile low-angle medium shot, man unbuttons trench coat, kisses her neck, coat half open' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 窗前】男人将她压在落地窗前，从身后站姿后入，霓虹灯光映照', image_prompt: 'Vertical three-quarter rear low-angle wide shot, man presses her to window, standing rear entry, neon lights reflecting' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 传教士】传教士在床上，风衣垫在身下，霓虹灯光透过雨帘', image_prompt: 'Vertical overhead bird\'s-eye wide shot, missionary on bed, trench coat as padding, neon light through rain-streaked glass' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 骑乘】女人在上方骑乘，雨夜霓虹灯光照亮身体', image_prompt: 'Vertical side medium low-angle shot, woman riding on top, rain-soaked neon light illuminating her body' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 后入】从身后后入，她双手按在玻璃上，霓虹灯反射', image_prompt: 'Vertical over-the-shoulder wide shot, low angle, doggy, her hands pressed to glass, neon reflections' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 高潮】高潮表情特写，雨夜霓虹灯光闪烁', image_prompt: 'Vertical three-quarter front medium wide shot, climax expression, rain-streaked neon lights flickering' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到腹部，霓虹灯光透过雨帘照亮', image_prompt: 'Vertical silhouette wide shot from behind, ejaculation on stomach, neon light through rain-streaked glass' },
    ]
  },
  {
    id: 'apartment_window',
    title: 'High-rise Apartment Floor-to-ceiling Window',
    titleZh: '高层公寓落地窗之夜',
    category: '都市夜景',
    description: '高层公寓落地窗边的激情剧情，从相遇到高潮的完整9格分镜',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, modern high-rise apartment living room at night, huge floor-to-ceiling glass windows showing city skyline, dim warm floor lamp, soft city lights outside, clean contemporary interior, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿黑色真丝家居吊带裙，男人穿白色T恤和灰色长裤，两人坐在沙发上，城市灯光在身后，男人倾身轻吻她', image_prompt: 'Vertical full-body front wide establishing shot, woman in black silk nightgown, man in white t-shirt and grey pants, sitting on sofa with city lights behind, man leaning in for a soft kiss' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 亲吻】深吻，男人手滑入她吊带裙肩带，衣衫仍在', image_prompt: 'Vertical three-quarter rear high-angle wide shot, , deep passionate kiss, man hand sliding under her nightgown strap, clothes still on' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 撩拨】女人跨坐在他身上，缓慢磨蹭，吊带裙褪到腰间', image_prompt: 'Vertical side profile low-angle medium shot, woman straddling him on the sofa, slow grinding, nightgown pushed to waist' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 站姿】男人站起将她抱到玻璃窗前站姿面对面对入，城市天际线模糊', image_prompt: 'Vertical three-quarter rear low-angle wide shot, man standing up and lifting her against the glass window, standing sex facing each other, city skyline blurred behind' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 深入】女人一条腿高高抬起，男人抵着她深入玻璃，窗户起雾', image_prompt: 'Vertical overhead bird\'s-eye wide shot, woman one leg raised high, man thrusting while holding her against the cold glass, fog forming on the window' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 后入】女人转身双手按在玻璃上，男人从身后站姿后入，霓虹灯反射', image_prompt: 'Vertical side medium low-angle shot, low angle shot, woman turned around, hands pressed on the glass, man entering from behind in standing doggy, neon city lights reflecting' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 地面】两人移到厚地毯上，女人仰卧，男人深入传教士', image_prompt: 'Vertical over-the-shoulder wide shot, both moving to the thick carpet, woman on her back, legs wide, man in deep missionary' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 高潮】两人满是汗水，她弓身呻吟，他紧抱她', image_prompt: 'Vertical three-quarter front medium wide shot, , woman arching and moaning, man holding her tight, both sweating, nearing climax' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 射精】男人拔出射精到她的腹部和胸部，精液缓缓流淌', image_prompt: 'Vertical silhouette wide shot from behind, man pulling out and ejaculating across her stomach and breasts, cum dripping slowly, city lights still glowing outside the glass' },
    ]
  },
  {
    id: 'limo_night',
    title: 'Stretch Limousine Night',
    titleZh: '加长豪车之夜',
    category: '都市夜景',
    description: '加长豪车内的激情剧情，从相遇到高潮的完整9格分镜',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, stretch limousine interior at night, leather seats, city lights through tinted windows, champagne, luxury setting, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 上车】女人穿黑色晚礼服和高跟鞋，男人穿深色西装，两人在豪车后座举杯香槟，城市灯光闪烁', image_prompt: 'Vertical full-body front wide establishing shot, couple in limo backseat, woman in black evening gown and heels, man in dark suit, toasting champagne, city lights flickering' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 深吻】深吻，手滑入裙摆，晚礼服仍穿着', image_prompt: 'Vertical three-quarter rear high-angle wide shot, deep kiss, hand sliding under skirt, evening gown still on' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 跨坐】女人跨坐到他身上，晚礼服褪到腰间，高跟鞋未脱', image_prompt: 'Vertical side profile low-angle medium shot, woman straddles him, gown pushed to waist, high heels still on' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 骑乘】在皮革座椅上骑乘，丝袜膝盖处磨破', image_prompt: 'Vertical three-quarter rear low-angle wide shot, riding on leather seat, stockings torn at knees' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 传教士】传教士，头枕在车门上，西装外套丢在一旁', image_prompt: 'Vertical overhead bird\'s-eye wide shot, missionary, head on door, suit jacket tossed aside' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 后入】从身后后入，车窗反射霓虹光', image_prompt: 'Vertical side medium low-angle shot, low angle, doggy, neon lights reflecting in window' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 侧卧】侧卧在长座椅上，衣物堆在脚边', image_prompt: 'Vertical over-the-shoulder wide shot, spooning on long seat, clothes piled at feet' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 顶峰】高潮，汽车驶过霓虹灯，光芒扫过身体', image_prompt: 'Vertical three-quarter front medium wide shot, climax, neon lights sweeping across their bodies' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到腹部，车内昏暗灯光，香槟杯打翻', image_prompt: 'Vertical silhouette wide shot from behind, ejaculation on stomach, dim interior light, champagne glass tipped over' },
    ]
  },
  {
    id: 'elevator_night',
    title: 'Private Elevator Night',
    titleZh: '私人电梯之夜',
    category: '都市夜景',
    description: '私人电梯中的激情剧情，从相遇到高潮的完整9格分镜',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, private elevator at night, mirrored walls, emergency stop, confined space, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿黑色职业裙和高跟鞋，男人穿深色西装，两人走进电梯，她转身看他', image_prompt: 'Vertical full-body front wide establishing shot, woman in black business dress and heels, man in dark suit, she turns to look at him as elevator doors close' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 突吻】男人按下紧急停止，转身将她压在镜面上深吻', image_prompt: 'Vertical three-quarter rear high-angle wide shot, woman in black dress pressed to mirror, man in suit pinning her, deep passionate kiss' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 揽腰】靠在后壁上深吻，他的手滑入她裙摆', image_prompt: 'Vertical side profile low-angle medium shot, woman in dress with hand under her skirt, man kissing her neck against back wall' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 解衣】女人被抬起抵在镜面上，职业裙褪到腰间', image_prompt: 'Vertical three-quarter rear low-angle wide shot, woman lifted against mirror with dress at waist, man holding her thighs, entering her' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 站姿】站姿插入，裙摆堆积在脚踝，她从镜面看到自己', image_prompt: 'Vertical overhead bird\'s-eye wide shot, low angle, woman in heels with skirt at ankles, man thrusting into her, she watches in mirror' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 后入】从身后后入，多镜面反射，她双手撑镜', image_prompt: 'Vertical side medium low-angle shot, woman in heels hands pressed to mirror, man behind her in doggy, reflections multiplying' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 地板】坐在电梯地板上，高跟鞋散落一旁，他拉她靠近', image_prompt: 'Vertical over-the-shoulder wide shot, woman sitting on floor with heels scattered, man kneeling before her pulling her close' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 顶峰】高潮，镜子起雾，她弓身颤抖', image_prompt: 'Vertical three-quarter front medium wide shot, woman arching and trembling in climax, hands fogging the mirror, man gripping her hips' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到腹部，电梯灯光照亮湿润皮肤，他额头抵着她', image_prompt: 'Vertical silhouette wide shot from behind, man ejaculates on woman stomach, his forehead against hers, elevator light on glistening skin' },
    ]
  },
  {
    id: 'store_room',
    title: 'Storage Room',
    titleZh: '储藏室',
    category: '都市夜景',
    description: '储藏室中的激情剧情，从相遇到高潮的完整9格分镜',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, cluttered storage room, dim light, boxes and shelves, hidden encounter, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 潜入】女人穿白色针织衫和牛仔裤，男人穿灰色卫衣，两人溜进储藏室关上门', image_prompt: 'Vertical full-body front wide establishing shot, couple sneaks into storage, woman in white knit top and jeans, man in grey hoodie, door closes' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 偷吻】在货架间深吻，衣衫完整', image_prompt: 'Vertical three-quarter rear high-angle wide shot, kiss between shelves, both fully clothed' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 解衣】针织衫撩起，靠在纸箱上，仰头轻喘', image_prompt: 'Vertical side profile low-angle medium shot, knit top lifted, leaning against boxes, head tilted back' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 传教士】牛仔裤褪到膝盖，传教士在旧地毯上', image_prompt: 'Vertical three-quarter rear low-angle wide shot, jeans pulled to knees, missionary on old carpet' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 女上】女人在上方骑乘，上衣全脱', image_prompt: 'Vertical overhead bird\'s-eye wide shot, woman riding on top, top fully removed' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 后入】从身后后入，货架为背景，内衣扔在一旁', image_prompt: 'Vertical side medium low-angle shot, low angle, doggy, shelves behind, lingerie tossed aside' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 侧卧】侧卧在旧沙发上，两人肌肤相贴', image_prompt: 'Vertical over-the-shoulder wide shot, spooning on old couch, skin pressed together' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 顶峰】高潮，灰尘在光线中飞舞', image_prompt: 'Vertical three-quarter front medium wide shot, climax, dust motes dancing in light' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到腹部，昏暗灯光下清晰可见', image_prompt: 'Vertical silhouette wide shot from behind, ejaculation on stomach, clearly visible in dim light' },
    ]
  },
  {
    id: 'jacuzzi_night',
    title: 'Night Jacuzzi',
    titleZh: '夜间按摩浴缸',
    category: '都市夜景',
    description: '夜间按摩浴缸的激情剧情，从相遇到高潮的完整9格分镜',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, outdoor jacuzzi at night, steam rising, bubbles, city lights or stars above, wet skin, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 入水】女人穿红色比基尼和白色浴巾，男人穿黑色泳裤，两人踏入热气升腾的按摩浴缸', image_prompt: 'Vertical full-body front wide establishing shot, woman in red bikini and white towel, man in black swim trunks, both stepping into steaming jacuzzi' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 水下】水下亲吻，女人比基尼肩带滑落，气泡环绕', image_prompt: 'Vertical three-quarter rear high-angle wide shot, underwater kiss, her bikini strap slipping, bubbles swirling' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 濡湿】女人坐在他身上，比基尼褪到腰间，水花四溅', image_prompt: 'Vertical side profile low-angle medium shot, woman sits on his lap, bikini top pushed to waist, splashing water' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 骑乘】比基尼完全褪下，湿身骑乘体位，水波荡漾', image_prompt: 'Vertical three-quarter rear low-angle wide shot, bikini fully removed, wet riding position, rippling water' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 后入】从身后后入，她趴在浴缸边沿，水波荡漾', image_prompt: 'Vertical overhead bird\'s-eye wide shot, low angle, doggy style, she leans on jacuzzi edge, water rippling' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 托举】男人站起抱起她，水珠从身体滑落', image_prompt: 'Vertical side medium low-angle shot, man lifts her in the water, droplets sliding off bodies' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 侧卧】侧卧在浴缸边缘，湿发贴在脸上', image_prompt: 'Vertical over-the-shoulder wide shot, lying on jacuzzi edge, wet hair on face' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 顶峰】高潮来临，水花飞溅，蒸汽弥漫', image_prompt: 'Vertical three-quarter front medium wide shot, climax, water splashing, steam filling the air' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到腹部，蒸汽中可见，两人相拥', image_prompt: 'Vertical silhouette wide shot from behind, ejaculation on stomach visible in steam, couple embracing' },
    ]
  },
  {
    id: 'pool_night',
    title: 'Night Swimming Pool',
    titleZh: '夜间泳池',
    category: '都市夜景',
    description: '夜间泳池的激情剧情，从相遇到高潮的完整9格分镜',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, indoor swimming pool at night, blue water reflections, steam, tile floor, aquatic atmosphere, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿浅蓝连体泳衣，男人穿黑色泳裤，两人在泳池边蓝色水光下相遇', image_prompt: 'Vertical full-body front wide establishing shot, couple by pool, woman in light blue one-piece swimsuit, man in black swim trunks, blue water light' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 入水】跳入水中，水下亲吻，泳衣仍穿', image_prompt: 'Vertical three-quarter rear high-angle wide shot, jump in, underwater kiss, swimwear still on' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 湿吻】在泳池边湿身亲吻，泳衣肩带滑落', image_prompt: 'Vertical side profile low-angle medium shot, wet kissing by pool edge, swimsuit strap slipping' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 传教士】泳衣褪下，传教士在泳池边瓷砖上', image_prompt: 'Vertical three-quarter rear low-angle wide shot, swimsuit removed, missionary on pool edge tiles' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 水中骑乘】女人在水中骑乘，水波荡漾', image_prompt: 'Vertical overhead bird\'s-eye wide shot, woman riding in water, ripples around them' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 后入】从身后后入，水花四溅，湿发贴背', image_prompt: 'Vertical side medium low-angle shot, low angle, doggy, splashing, wet hair on back' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 侧卧】侧卧在泳池边缘，身体湿润', image_prompt: 'Vertical over-the-shoulder wide shot, lying on pool edge, body glistening wet' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 顶峰】高潮，水面波纹扩散', image_prompt: 'Vertical three-quarter front medium wide shot, climax, ripples spreading on water' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到腹部，蓝色水光反射', image_prompt: 'Vertical silhouette wide shot from behind, ejaculation on stomach, blue water reflection' },
    ]
  },
  {
    id: 'rooftop_night',
    title: 'Night Rooftop',
    titleZh: '深夜天台',
    category: '都市夜景',
    description: '深夜天台上的激情剧情，从相遇到高潮的完整9格分镜',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, rooftop at night, city skyline, stars, wind, urban setting, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 天台】女人穿深色大衣和牛仔裤，男人穿黑色夹克，两人站在天台边缘，城市天际线在身后', image_prompt: 'Vertical full-body front wide establishing shot, woman in dark coat and jeans, man in black jacket, couple on rooftop edge with skyline behind' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 风中】男人在风中吻她，大衣仍未脱', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man kisses her in the wind, coat still on' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 天台】靠在天台设备上深吻，大衣褪到肩膀', image_prompt: 'Vertical side profile low-angle medium shot, kissing against rooftop equipment, coat slipped to shoulders' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 解衣】大衣褪到腰间，她背靠设备', image_prompt: 'Vertical three-quarter rear low-angle wide shot, coat pushed to waist, she leans against equipment' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 女上】女人在上方骑乘，城市灯光在身后', image_prompt: 'Vertical overhead bird\'s-eye wide shot, woman riding, city lights behind' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 后入】从身后后入，城市全景', image_prompt: 'Vertical side medium low-angle shot, low angle, doggy, city panorama' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 站姿】站姿面对玻璃护栏', image_prompt: 'Vertical over-the-shoulder wide shot, standing against glass railing' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 顶峰】高潮，风吹动头发，她弓身颤抖', image_prompt: 'Vertical three-quarter front medium wide shot, woman arching and trembling in climax, wind blowing through her hair, man gripping her hips' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到腹部，城市夜景', image_prompt: 'Vertical silhouette wide shot from behind, ejaculation, city night view' },
    ]
  },
  // ═══════════════════════════════════════════════════════════════════════════
  // 分类：自然野外（5个）
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'forest_rain',
    title: 'Forest Clearing After Rain',
    titleZh: '雨后郊外森林空地',
    category: '自然野外',
    description: '雨后郊外森林空地上的激情剧情，从相遇到高潮的完整9格分镜',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, secluded forest clearing after light rain, wet moss and leaves, soft diffused daylight, misty air, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿橄榄色户外夹克和牛仔裤，男人穿灰色帽衫和工装裤，走进湿漉漉的空地', image_prompt: 'Vertical full-body front wide establishing shot, woman in light olive outdoor jacket and jeans, man in grey hoodie and cargo pants, walking into the wet clearing' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 亲吻】男人将她拉到树干上深情拥吻，两人夹克仍然拉上', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man pulls her against a tree trunk, deep clothed kiss, both jackets still zipped' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 撩拨】他双手捧着她的脸，她的手指抓着他的帽衫，仍全身着装', image_prompt: 'Vertical side profile low-angle medium shot, his hands framing her face, her fingers gripping his hoodie, still fully dressed' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 准备】男人将她放倒在柔软的苔藓上，亲吻她的脖子，夹克仍然穿着', image_prompt: 'Vertical three-quarter rear low-angle wide shot, man lowers her onto soft moss, kissing her neck while jackets remain on' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】夹克褪到肩膀，传教士在苔藓上进行', image_prompt: 'Vertical overhead bird\'s-eye wide shot, jackets slipped to shoulders, missionary on moss' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 骑乘】女人在上方骑乘，雨滴从树叶滴落', image_prompt: 'Vertical side medium low-angle shot, woman riding on top, raindrops falling from leaves' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 后入】女人俯身抓着树枝，男人从身后后入式', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent forward gripping a branch, man thrusting from behind in doggy' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她面部和他在她腰部的手部大特写，节奏激烈', image_prompt: 'Vertical three-quarter front medium wide shot, her face and his hand gripping her hip, intense rhythm' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 高潮】男人拔出射精到下背部和臀部曲线，精液在苔藓上流淌', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and the curve of her buttocks, cum dripping onto wet moss' },
    ]
  },
  {
    id: 'mountain_night',
    title: 'Mountain Viewpoint Night',
    titleZh: '山顶观景台夜色',
    category: '自然野外',
    description: '山顶观景台上的激情剧情，从相遇到高潮的完整9格分镜',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, mountain viewpoint at night, distant city lights, stars, cool wind, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿厚羽绒服和登山裤，男人穿冲锋衣，两人站在观景台', image_prompt: 'Vertical full-body front wide establishing shot, woman in puffy down jacket and hiking pants, man in windbreaker, standing at viewpoint' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 亲吻】男人拉下羽绒服拉链，亲吻她脖子', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man unzips down jacket, kisses her neck' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 深吻】两人深吻，羽绒服半敞', image_prompt: 'Vertical side profile low-angle medium shot, deep kiss, down jacket half open' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 传教士】传教士在观景台长椅上，羽绒服垫在身下', image_prompt: 'Vertical three-quarter rear low-angle wide shot, missionary on viewpoint bench, down jacket as padding' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 骑乘】女人在上方骑乘，星空在头顶', image_prompt: 'Vertical overhead bird\'s-eye wide shot, woman riding on top, starry sky above' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 后入】从身后后入，她双手撑在栏杆上', image_prompt: 'Vertical side medium low-angle shot, low angle, doggy, her hands braced on railing' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 侧卧】侧卧在防潮垫上，他进入她', image_prompt: 'Vertical over-the-shoulder wide shot, spooning on sleeping pad, he enters her' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 高潮】高潮表情，星光闪烁', image_prompt: 'Vertical three-quarter front medium wide shot, climax expression, stars twinkling' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到腹部，山顶夜色清冷', image_prompt: 'Vertical silhouette wide shot from behind, ejaculation on stomach, cool mountain night' },
    ]
  },
  {
    id: 'beach_sunset',
    title: 'Sunset Beach',
    titleZh: '日落海滩',
    category: '自然野外',
    description: '日落海滩的激情剧情，从相遇到高潮的完整9格分镜',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, secluded beach at golden sunset, warm orange sky, gentle waves, soft sand, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 夕照】女人穿白色度假连衣裙和藤编凉鞋，男人穿浅色亚麻衬衫和短裤，女人在沙滩上散步，男人在身后跟随', image_prompt: 'Vertical full-body front wide establishing shot, woman in white resort dress and woven sandals, man in linen shirt and shorts, woman walking on beach, man following behind' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 牵手】男人拉住她的手，两人深吻，连衣裙仍穿着', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man takes her hand, deep kiss, dress still on' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 沙滩巾】躺在沙滩巾上亲吻，连衣裙滑到腰间', image_prompt: 'Vertical side profile low-angle medium shot, kissing on beach towel, dress slipped to waist' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 传教士】传教士在沙滩上，连衣裙完全褪下', image_prompt: 'Vertical three-quarter rear low-angle wide shot, missionary on beach, dress fully removed' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 骑乘】女人在上方骑乘，夕阳剪影', image_prompt: 'Vertical overhead bird\'s-eye wide shot, woman riding on top, sunset silhouette' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 后入】后入，海浪拍打', image_prompt: 'Vertical side medium low-angle shot, low angle, doggy style, waves crashing' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 侧卧】侧卧位，脚趾蜷缩', image_prompt: 'Vertical over-the-shoulder wide shot, spooning position, toes curling' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 高潮】高潮，沙子粘在肌肤上', image_prompt: 'Vertical three-quarter front medium wide shot, climax, sand on skin' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到腹部，夕阳余晖', image_prompt: 'Vertical silhouette wide shot from behind, ejaculation on stomach, sunset glow' },
    ]
  },
  {
    id: 'boat_night',
    title: 'Night on a Boat',
    titleZh: '夜间小船',
    category: '自然野外',
    description: '夜间小船上的激情剧情，从相遇到高潮的完整9格分镜',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, small boat at night, water reflections, moonlight, gentle waves, intimate space, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 泛舟】女人穿白色吊带裙和凉鞋，男人穿浅蓝衬衫和短裤，两人坐在小船上，月光洒落水面', image_prompt: 'Vertical full-body front wide establishing shot, couple on boat, woman in white sundress and sandals, man in light blue shirt and shorts, moonlight on water' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 深吻】船轻轻摇晃，两人深吻，吊带裙肩带滑落', image_prompt: 'Vertical three-quarter rear high-angle wide shot, boat rocking, deep kiss, sundress strap slipping' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 躺下】女人躺在船底，男人覆盖，吊带裙褪到腰间', image_prompt: 'Vertical side profile low-angle medium shot, woman lying in boat, man over her, sundress pushed to waist' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 传教士】传教士在船底，衬衫未脱', image_prompt: 'Vertical three-quarter rear low-angle wide shot, missionary in boat, shirt still on' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 骑乘】女人坐起骑乘，水波荡漾，凉鞋落在船边', image_prompt: 'Vertical overhead bird\'s-eye wide shot, woman riding, water ripples, sandals at boat edge' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 后入】从身后后入，船轻轻摇晃，月光照背', image_prompt: 'Vertical side medium low-angle shot, low angle, doggy, boat rocking, moonlight on back' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 侧卧】侧卧位，空间狭小，肌肤相贴', image_prompt: 'Vertical over-the-shoulder wide shot, spooning, tight space, skin touching' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 顶峰】高潮，船体摇晃加剧，水花溅起', image_prompt: 'Vertical three-quarter front medium wide shot, climax, boat shaking harder, water splashing' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到腹部，月光水波倒影', image_prompt: 'Vertical silhouette wide shot from behind, ejaculation on stomach, moonlight reflected on ripples' },
    ]
  },
  {
    id: 'cabin_winter',
    title: 'Winter Cabin',
    titleZh: '冬日小屋',
    category: '自然野外',
    description: '冬日小屋的激情剧情，从相遇到高潮的完整9格分镜',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, cozy winter cabin, fireplace, snow outside window, warm light, blankets, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 壁炉】女人穿奶油色高领毛衣和牛仔裤，男人穿深灰毛衣和卡其裤，两人坐在壁炉前，他伸手轻抚她脸颊', image_prompt: 'Vertical full-body front wide establishing shot, woman in cream turtleneck sweater and jeans, man in dark grey sweater and khaki pants, sitting by fireplace, he strokes her cheek tenderly' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拥吻】深吻，他手伸入毛衣下摆，她仰头轻喘', image_prompt: 'Vertical three-quarter rear high-angle wide shot, woman in cream turtleneck, man in grey sweater, deep kiss, his hand sliding under her sweater, her head tilted back' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 地毯】在地毯上亲吻，毛衣褪到肩膀，火光映照肌肤', image_prompt: 'Vertical side profile low-angle medium shot, woman with sweater pulled to shoulders, man in khaki pants, kissing on rug, firelight on bare skin' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 传教士】传教士在壁炉前，牛仔裤褪到膝盖，他进入她', image_prompt: 'Vertical three-quarter rear low-angle wide shot, woman on back with jeans at knees, man in grey sweater entering her in missionary by fireplace' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 骑乘】女人在上方骑乘，毛衣丢在一旁，雪花飘落窗外', image_prompt: 'Vertical overhead bird\'s-eye wide shot, woman riding on top with sweater off, man lying beneath her, snow falling outside window' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 后入】从身后后入，火光剪影，她抓着地毯', image_prompt: 'Vertical side medium low-angle shot, silhouette, woman on all fours gripping blanket, man behind her in doggy, firelight casting shadows' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 侧卧】侧卧在厚毯上，手臂环绕腰际，他进入她', image_prompt: 'Vertical over-the-shoulder wide shot, woman lying on side, man spooning behind her with arm around waist, entering her' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 顶峰】高潮，火光闪烁，她弓身呻吟', image_prompt: 'Vertical three-quarter front medium wide shot, woman arching her back and moaning, man holding her hips, climax with fire flickering' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到腹部，窗外白雪，他俯身看她', image_prompt: 'Vertical silhouette wide shot from behind, man ejaculates on woman stomach, he gazes down at her, snow visible outside window' },
    ]
  },
  // ═══════════════════════════════════════════════════════════════════════════
  // 分类：猎奇场景（10个）- 暗黑/刺激/冒险
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'dark_alley',
    title: 'Dark Alley Night',
    titleZh: '雨夜黑暗小巷',
    category: '猎奇场景',
    description: '雨夜黑暗小巷中的激情剧情，粗暴而刺激',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, narrow dark alley at night, wet brick walls, distant neon glow, heavy rain, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿黑色皮衣和破洞牛仔裤，男人穿深色连帽衫，他将她推到湿砖墙前', image_prompt: 'Vertical full-body front wide establishing shot, woman in black leather jacket and ripped jeans, man in dark hoodie pins her against wet brick wall' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】男人拉下她头发，隔着皮衣强吻她脖子，全身着装完整', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man yanks her hair back and bites her neck over jacket collar, both fully clothed' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 压制】将她双手按在墙上，粗暴深吻，皮衣仍在', image_prompt: 'Vertical side profile low-angle medium shot, man forces rough clothed kiss while pinning both wrists above her head against wall' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 打屁股】隔着牛仔裤打屁股，然后拉下拉链', image_prompt: 'Vertical three-quarter rear low-angle wide shot, he spanks her ass over jeans, then rips the zipper down' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】牛仔裤推到膝盖，站姿后入，继续拉她头发', image_prompt: 'Vertical overhead bird\'s-eye wide shot, jeans shoved to knees, man enters her hard in standing rear entry while pulling her hair' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 抬腿】抬起一条腿，激烈插入，手掐住她喉咙', image_prompt: 'Vertical side medium low-angle shot, he lifts one leg high and fucks her aggressively against wall, hand around her throat lightly' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 后入】双手扶墙，从身后激烈插入，不停打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent forward with hands on wall, man pounding from behind while delivering sharp spanks' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】泪痕斑斑的脸和他揪着她卷发的拳头', image_prompt: 'Vertical three-quarter front medium wide shot, her tear-streaked face and his fist in her curly hair' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到她脸上和口中，雨水混合精液流淌', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her face and open mouth, thick cum dripping down her cheeks in the rain' },
    ]
  },
  {
    id: 'parking_garage',
    title: 'Underground Parking Garage',
    titleZh: '地下停车场角落',
    category: '猎奇场景',
    description: '地下停车场角落中的激情剧情，粗暴而刺激',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, dim underground parking garage at night, concrete pillars, cold fluorescent light, empty cars, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿短风衣和黑裙，男人穿皮夹克，将她推到水泥柱前', image_prompt: 'Vertical full-body front wide establishing shot, woman in short trench coat and black skirt, man in leather jacket shoves her against concrete pillar' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】捏住她下巴强吻，风衣仍扣着', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her jaw roughly and forces deep clothed kiss, coat still buttoned' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 转身】转身按在柱子上，单手缚住双手，打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he spins her around, pins both wrists behind her back with one hand, spanks her over skirt' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩裙】裙子掀到腰间，内裤拨到一边', image_prompt: 'Vertical three-quarter rear low-angle wide shot, skirt flipped up, underwear ripped aside' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】弯折在汽车引擎盖上，从身后激烈插入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man bends her over hood of nearby car and enters her hard from behind' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 拉发】拉她头发如缰绳，另一手在她屁股上留下红印', image_prompt: 'Vertical side medium low-angle shot, he pulls her hair like a rein while slamming into her, other hand leaving red marks on her ass' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 车盖】脸贴在冰冷的引擎盖上，全身重量压入', image_prompt: 'Vertical over-the-shoulder wide shot, woman face down on cold car hood, man full-weight prone bone pounding' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】脸颊压在金属上，手轻掐她喉咙', image_prompt: 'Vertical three-quarter front medium wide shot, her cheek pressed against metal and his hand choking lightly' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和屁股缝隙，精液在引擎盖上积成一滩', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and crack of her ass, cum pooling on car hood' },
    ]
  },
  {
    id: 'warehouse_rust',
    title: 'Abandoned Warehouse Iron Frame',
    titleZh: '废弃仓库铁架',
    category: '猎奇场景',
    description: '废弃仓库铁架中的激情剧情，粗暴而刺激',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, abandoned industrial warehouse at night, rusted metal beams, broken windows, single shaft of moonlight, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿 oversized 破洞牛仔夹克和破洞牛仔裤，男人穿黑色衬衫，推到生锈铁柱前', image_prompt: 'Vertical full-body front wide establishing shot, woman in oversized denim jacket and ripped jeans, man in black shirt pushes her against rusted iron pillar' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 绑缚】用皮带将她双手松松绑在面前，全身着装，粗暴亲吻', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man uses belt to loosely bind her wrists in front of her, still fully clothed, rough kiss' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 跪地】强迫她跪下，紧抓头发让她抬头看，仍穿着衣服', image_prompt: 'Vertical side profile low-angle medium shot, he forces her to her knees, grips her hair tightly and makes her look up while still dressed' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 打绑】皮带仍在手上，拉起来隔着牛仔裤狠打屁股', image_prompt: 'Vertical three-quarter rear low-angle wide shot, belt still around her wrists, he pulls her up and spanks her hard over the jeans' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】牛仔裤拉下，举高绑着的双手，站姿面对面插入柱子上', image_prompt: 'Vertical overhead bird\'s-eye wide shot, jeans yanked down, man lifts her bound wrists above her head and fucks her in standing face-to-face against pillar' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 后入】转身，保持皮带束缚，站姿后入', image_prompt: 'Vertical side medium low-angle shot, he turns her around, keeps belt restraint and pounds her in standing doggy' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 跪地】跪在灰尘地面上，身后粗暴后入，拉皮带如缰绳', image_prompt: 'Vertical over-the-shoulder wide shot, woman on her knees on dusty floor, man behind her in rough doggy while pulling belt like a leash' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】皮带勒入手腕和她张嘴的表情', image_prompt: 'Vertical three-quarter front medium wide shot, belt digging into her wrists and her open-mouthed expression' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到她脸上和舌头上，精液滴落在灰尘地面', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates all over her face and tongue, cum dripping onto dusty floor' },
    ]
  },
  {
    id: 'forest_night',
    title: 'Dark Forest Clearing Night',
    titleZh: '深夜森林空地',
    category: '猎奇场景',
    description: '深夜森林空地中的激情剧情，粗暴而刺激',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, dark forest clearing at night, tall trees, moonlight through branches, damp ground, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿深色帽衫和打底裤，男人穿战术夹克，按在粗壮树干上', image_prompt: 'Vertical full-body front wide establishing shot, woman in dark hoodie and leggings, man in tactical jacket pins her against thick tree trunk' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 掩口】一手捂住她嘴，另一手隔着帽衫咬她脖子，全身着装', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man covers her mouth with one hand and bites her neck hard, both still fully clothed' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按树】强迫她双手在树后，摩擦她', image_prompt: 'Vertical side profile low-angle medium shot, he forces her hands behind tree and holds them there while grinding against her' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 打臀】打底裤拉下，留下红手印', image_prompt: 'Vertical three-quarter rear low-angle wide shot, leggings pulled down roughly, sharp spank leaving a red handprint' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】抬起双腿，站姿激烈插入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man lifts both her legs and fucks her hard against tree in rough standing position' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 跪地】落地四肢着地，激烈后入不停打屁股', image_prompt: 'Vertical side medium low-angle shot, he drops her to all fours on damp leaves and takes her in aggressive doggy while spanking continuously' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 压地】脸埋在落叶里，全身重量压入，手按她头', image_prompt: 'Vertical over-the-shoulder wide shot, woman face down in leaves, man full-weight prone bone with one hand pressing her head down' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】脸半埋在落叶里，他手指插入她发间', image_prompt: 'Vertical three-quarter front medium wide shot, her face half-buried in leaves and his fingers in her hair' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和屁股，精液混入泥土落叶', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and top of her ass cheeks, cum mixing with dirt and leaves' },
    ]
  },
  {
    id: 'rooftop_edge',
    title: 'High-rise Rooftop Edge',
    titleZh: '高楼天台边缘',
    category: '猎奇场景',
    description: '高楼天台边缘中的激情剧情，粗暴而刺激',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty high-rise rooftop at night, city lights far below, strong wind, concrete parapet, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿黑色长款大衣和靴子，男人穿黑色大衣，在边缘处抓住她', image_prompt: 'Vertical full-body front wide establishing shot, woman in long black coat and boots standing near edge, man in dark coat grabs her from behind' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】拉她头发让她看城市下方，全身着装', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man yanks her hair back and forces her to look at city below, still fully clothed' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 弯折】弯折在矮墙上，隔着大衣狠打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he bends her over parapet, spanks her hard over the coat' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩裙】大衣掀到腰间，内裤拨到一边', image_prompt: 'Vertical three-quarter rear low-angle wide shot, coat flipped up, underwear pushed aside, hands still gripping concrete' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后激烈插入，一只手拉头发，一只手轻掐喉咙', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her roughly from behind while she leans over edge, one hand in her hair, other lightly around her throat' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 抬腿】抬高一腿，站姿激烈插入', image_prompt: 'Vertical side medium low-angle shot, high-angle shot looking down at city, woman one leg lifted high, man slamming into her standing' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 举起】转身举起双腿，危险站姿插入', image_prompt: 'Vertical over-the-shoulder wide shot, he spins her around, lifts both legs and fucks her against parapet in risky standing hold' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】手抓边缘和他手掐她喉咙', image_prompt: 'Vertical three-quarter front medium wide shot, her hands gripping the edge and his hand around her neck' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到她脸上和口中，精液被夜风吹散', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her face and open mouth, cum blown by the night wind' },
    ]
  },
  {
    id: 'railway_pier',
    title: 'Abandoned Railway Bridge Pier',
    titleZh: '废弃铁路桥墩',
    category: '猎奇场景',
    description: '废弃铁路桥墩中的激情剧情，粗暴而刺激',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, under abandoned railway bridge at night, massive concrete pillars, graffiti, dim streetlight, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿破洞帽衫和工装裤，男人穿黑色夹克，推到涂鸦水泥柱前', image_prompt: 'Vertical full-body front wide establishing shot, woman in crop hoodie and cargo pants, man in black jacket shoves her against graffiti-covered pillar' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 按手】双手举高按住，粗暴亲吻，衣服仍在', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips both her wrists above her head and kisses her brutally, clothes still on' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 打臀】转身，隔着工装裤狠狠打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he turns her around and delivers several hard spanks over cargo pants' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】工装裤拉下，强迫她弓背', image_prompt: 'Vertical three-quarter rear low-angle wide shot, pants yanked down, he forces her to arch her back' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】站姿后入，保持双手按在头顶', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man fucks her hard in standing rear entry while keeping her wrists pinned above her head' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 跪地】跪地，拉她头发，跪姿后入', image_prompt: 'Vertical side medium low-angle shot, he drops her to her knees, pulls her hair and takes her from behind in rough kneeling doggy' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 压地】全身贴在水泥地上，全身重量压入，手按她脖子', image_prompt: 'Vertical over-the-shoulder wide shot, woman fully prone on concrete, man on top in heavy prone bone with hand pressing her neck' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】水泥擦伤她脸颊，他手指插入她卷发', image_prompt: 'Vertical three-quarter front medium wide shot, concrete scraping her cheek and his fingers in her curly hair' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和脊柱根部，精液滴落肮脏水泥', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and base of her spine, cum dripping onto dirty concrete' },
    ]
  },
  {
    id: 'bus_stop_night',
    title: 'Deserted Bus Stop Night',
    titleZh: '空旷夜班公交站台',
    category: '猎奇场景',
    description: '空旷夜班公交站台中的激情剧情，粗暴而刺激',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, deserted late-night bus stop shelter, glass and metal, single fluorescent light, empty street, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿短款破洞牛仔夹克和迷你裙坐在长凳上，男人穿黑色大衣坐下抓住她大腿', image_prompt: 'Vertical full-body front wide establishing shot, woman in short denim jacket and mini skirt sitting on bench, man in dark coat sits beside her and immediately grabs her thigh' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】拉回头发，在荧光灯下粗暴亲吻', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man pulls her hair back and forces rough clothed kiss under fluorescent light' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 玻璃】站起按在玻璃墙上，隔着裙子打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he stands her up, pins her against glass wall of shelter and spanks her over skirt' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩裙】裙子掀到腰间，内裤撕开', image_prompt: 'Vertical three-quarter rear low-angle wide shot, skirt flipped up, underwear torn' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】抬高一腿抵在玻璃上，站姿激烈插入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man lifts one of her legs high against glass and enters her hard in standing position' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 长凳】转身弯折在金属长凳上，后入打屁股', image_prompt: 'Vertical side medium low-angle shot, he turns her around, bends her over metal bench and pounds her in doggy while spanking' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 压凳】脸趴在长凳上，全身重量从背后压入，手掐喉咙', image_prompt: 'Vertical over-the-shoulder wide shot, woman face down on bench, man full-weight from behind with hand around her throat' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】脸压在冷金属上，手抓她头发', image_prompt: 'Vertical three-quarter front medium wide shot, her face against cold metal and his grip on her hair' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到她脸上和金属长凳上，荧光灯下可见', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her face and the metal bench, cum under harsh fluorescent light' },
    ]
  },
  {
    id: 'construction_scaffold',
    title: 'Construction Site Scaffolding',
    titleZh: '施工中的工地脚手架',
    category: '猎奇场景',
    description: '施工中的工地脚手架中的激情剧情，粗暴而刺激，画面多样性丰富',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, unfinished construction site at night, metal scaffolding, concrete dust, single work light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿工装外套和紧身裤，男人穿黑色衬衫，推到金属脚手架前', image_prompt: 'Vertical full-body front wide establishing shot, woman in work jacket and tight pants, man in black shirt pushes her against metal scaffolding' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 绑缚】用工地绳索将她双手松松绑在脚手架管上，全身着装', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man uses piece of rope from site to loosely bind her wrists to scaffolding bar, still fully clothed' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 打臀】被绑状态下隔着裤子狠打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he spanks her hard over pants while she is bound' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】紧身裤拉下，绑着的双手抓着金属', image_prompt: 'Vertical three-quarter rear low-angle wide shot, pants pulled down, her bound hands gripping metal' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后激烈插入，被绑在脚手架上', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her roughly from behind while she is tied to scaffolding' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 变姿】抬高一腿站姿变化，仍用绳索束缚', image_prompt: 'Vertical side medium low-angle shot, he lifts one leg and fucks her in standing variation, still using rope restraint' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 深弯】深弯身体，激烈插入，拉绳索如缰绳', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent deeply, man slamming into her while pulling rope like a leash' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】绳索勒入手腕和她张嘴表情', image_prompt: 'Vertical three-quarter front medium wide shot, rope around her wrists and her open-mouthed expression' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和金属管，精液滴落灰尘地面', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and the metal bar, cum dripping onto dusty ground' },
    ]
  },
  {
    id: 'beach_rocks',
    title: 'Rocky Beach Night',
    titleZh: '海边礁石夜色',
    category: '猎奇场景',
    description: '海边礁石夜色中的激情剧情，粗暴而刺激',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, rocky secluded beach at night, dark waves, wet rocks, moonlight, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿 oversized 衬衫和短裤，男人穿深色T恤，推到大平坦岩石上', image_prompt: 'Vertical full-body front wide establishing shot, woman in oversized shirt and shorts, man in dark t-shirt pushes her down onto large flat rock' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】抓住头发让她头后仰粗暴亲吻，海风吹拂', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair and forces her head back for rough clothed kiss, sea wind blowing' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按岩】双手按在岩石上举高，摩擦她', image_prompt: 'Vertical side profile low-angle medium shot, he pins both her wrists to rock above her head and grinds against her' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】短裤拉下，光屁股上狠狠一巴掌', image_prompt: 'Vertical three-quarter rear low-angle wide shot, shorts yanked down, sharp spank on her bare skin' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】传教士在湿岩石上，激烈插入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man spreads her legs and fucks her hard in missionary on wet rock' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 翻转】翻身四肢着地，激烈后入拉头发', image_prompt: 'Vertical side medium low-angle shot, he flips her onto all fours on rock and takes her in aggressive doggy while pulling her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 压岩】脸贴在冰冷岩石上，全身重量压入，手按她后颈', image_prompt: 'Vertical over-the-shoulder wide shot, woman face down against cold rock, man full-weight prone bone with hand on back of her neck' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】脸颊压在湿石头上，手指插入她卷发', image_prompt: 'Vertical three-quarter front medium wide shot, her cheek against wet stone and his fingers tangled in her curly hair' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和岩石表面，海浪飞溅精液', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and rock surface, cum washed by sea spray' },
    ]
  },
  {
    id: 'mountain_pavilion',
    title: 'Abandoned Mountain Pavilion',
    titleZh: '山顶废弃观景亭',
    category: '猎奇场景',
    description: '山顶废弃观景亭中的激情剧情，粗暴而刺激',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, abandoned wooden viewpoint pavilion on mountain at night, broken railings, distant city glow, strong wind, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿长款大衣和靴子，男人穿黑色夹克，推到亭子木柱前', image_prompt: 'Vertical full-body front wide establishing shot, woman in long coat and boots, man in dark jacket forces her against wooden pillar of pavilion' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 咬肩】拉回头发狠咬她肩膀，隔着大衣', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man yanks her hair back hard and bites her shoulder over the coat' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 绑缚】用皮带将双手绑在柱后，全身着装', image_prompt: 'Vertical side profile low-angle medium shot, he uses belt to bind her wrists behind pillar, still fully clothed' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 打臀】大衣打开，裤子拉下，狠狠打屁股', image_prompt: 'Vertical three-quarter rear low-angle wide shot, coat opened, pants pulled down, several hard spanks' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入被绑在柱子上的她，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind while she is bound to pillar, rough standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 举起】抬起双腿，悬空站姿插入', image_prompt: 'Vertical side medium low-angle shot, he lifts both her legs and fucks her in suspended standing position against wood' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 栏杆】弯折在破损栏杆上，激烈插入拉皮带', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over broken railing, man pounding her while pulling belt' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】皮带勒入手腕和她在风中飘扬的卷发', image_prompt: 'Vertical three-quarter front medium wide shot, belt around her wrists and her wind-blown curly hair' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到她脸上和口中，精液被山风吹散', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her face and open mouth, cum caught by mountain wind' },
    ]
  },
  // ═══════════════════════════════════════════════════════════════════════════
  // 分类：废弃工业场景（10个）
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'freight_train',
    title: 'Abandoned Freight Train',
    titleZh: '废弃货运火车车厢',
    category: '废弃工业',
    description: '废弃货运火车车厢中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty abandoned freight train car at night, rusted metal walls, single shaft of moonlight through open door, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿 oversized 破洞牛仔夹克和黑裤，男人穿深色工装夹克，推到火车车厢金属墙前', image_prompt: 'Vertical full-body front wide establishing shot, woman in oversized denim jacket and black pants, man in dark work jacket pushes her against metal wall of train car' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧捏她下巴粗暴亲吻，夹克仍在', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her jaw hard and forces rough clothed kiss, jacket still on' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按墙】转身按在墙上，双手举高，隔着黑裤打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he spins her around, pins both wrists high on wall and spanks her over pants' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】黑裤拉下，保持按手', image_prompt: 'Vertical three-quarter rear low-angle wide shot, pants yanked down, he keeps her wrists pinned' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入，手抵冷金属，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind while forcing her hands against cold metal, rough standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 抬腿】抬高一腿，激烈插入，拉头发', image_prompt: 'Vertical side medium low-angle shot, he lifts one of her legs high and fucks her hard against wall, other hand pulling her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 木箱】弯折在车厢内木箱上，激烈后入不停打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over wooden crate inside car, man pounding her in doggy while delivering sharp spanks' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】脸颊压在锈蚀金属上，拳头插入她卷发', image_prompt: 'Vertical three-quarter front medium wide shot, her cheek pressed to rusted metal and his fist in her curly hair' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到她脸上和口中，精液滴落肮脏火车地板', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her face and open mouth, cum dripping onto dirty train floor' },
    ]
  },
  {
    id: 'highway_pier',
    title: 'Highway Overpass Pier',
    titleZh: '高架桥下混凝土墩',
    category: '废弃工业',
    description: '高架桥下混凝土墩中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, under massive highway overpass at night, towering concrete pillars, distant car lights, cold concrete, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿短款皮衣和紧身牛仔裤，男人穿黑色帽衫，推到巨大水泥柱前', image_prompt: 'Vertical full-body front wide establishing shot, woman in short leather jacket and tight jeans, man in black hoodie shoves her against huge concrete pillar' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 掩口】一手捂嘴，隔着皮衣咬她脖子，全身着装', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man covers her mouth with one hand and bites her neck roughly, both fully clothed' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按柱】强迫双手在柱后，摩擦她', image_prompt: 'Vertical side profile low-angle medium shot, he forces her hands behind pillar and holds them there while grinding hard against her' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 打臀】牛仔裤拉下，留下红印', image_prompt: 'Vertical three-quarter rear low-angle wide shot, jeans pulled down, several hard spanks leaving red marks' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】抬起双腿，悬空站姿插入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man lifts both her legs and fucks her in suspended standing position against pillar' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 跪地】落地四肢着地，激烈后入拉头发如缰绳', image_prompt: 'Vertical side medium low-angle shot, he drops her to all fours on concrete and takes her in aggressive doggy while pulling her hair like a rein' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 压地】全身贴在冰冷地上，全身重量压入，手按她后颈', image_prompt: 'Vertical over-the-shoulder wide shot, woman fully prone on cold ground, man full-weight prone bone with hand pressing back of her neck' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】水泥擦伤皮肤，手指插入发间', image_prompt: 'Vertical three-quarter front medium wide shot, concrete scraping her skin and his fingers tangled in her hair' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和屁股，精液在水泥上积成一滩', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and top of her ass, cum pooling on concrete' },
    ]
  },
  {
    id: 'carousel_night',
    title: 'Abandoned Carousel',
    titleZh: '废弃游乐场旋转木马',
    category: '废弃工业',
    description: '废弃游乐场旋转木马中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, abandoned amusement park carousel at night, faded painted horses, broken lights, overgrown weeds, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿破洞夹克和迷你裙，男人穿黑色大衣，推到褪色彩马前', image_prompt: 'Vertical full-body front wide establishing shot, woman in crop jacket and mini skirt, man in dark coat pushes her against faded carousel horse' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】拉回头发粗暴亲吻，裙子仍在', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man yanks her hair back and forces deep clothed kiss, skirt still down' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 木马】弯折在木马上，隔着裙子狠打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he bends her over wooden horse and spanks her hard over skirt' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩裙】裙子掀到腰间，内裤撕开', image_prompt: 'Vertical three-quarter rear low-angle wide shot, skirt flipped up, underwear ripped aside' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入，她抓着木马杆，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind while she grips carousel pole, rough standing doggy' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 骑坐】抬到木马上面对面坐着插入，手轻掐喉咙', image_prompt: 'Vertical side medium low-angle shot, he lifts her onto horse facing him and fucks her in seated reverse position, hands around her throat lightly' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 压马】脸趴在木马上，全身重量从背后压入，不停打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman face down across wooden horse, man full-weight from behind with continuous spanking' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】手抓褪色油漆，手插入她卷发', image_prompt: 'Vertical three-quarter front medium wide shot, her hands gripping faded paint and his hand in her curly hair' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和木马上，精液沿褪色油漆流淌', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and wooden horse, cum dripping down faded paint' },
    ]
  },
  {
    id: 'lighthouse_platform',
    title: 'Abandoned Lighthouse Platform',
    titleZh: '海边废弃灯塔平台',
    category: '废弃工业',
    description: '海边废弃灯塔平台中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, abandoned lighthouse platform at night, strong sea wind, dark waves below, rusted metal railing, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿长款风衣和靴子，男人穿黑色夹克，在栏杆处从身后抓住她', image_prompt: 'Vertical full-body front wide establishing shot, woman in long windbreaker and boots, man in dark jacket grabs her from behind against railing' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】用力拉头发让她看黑暗的海面，全身着装', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man pulls her hair hard and forces her to look at dark sea, still fully clothed' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 栏杆】弯折在锈蚀栏杆上，隔着风衣狠打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he bends her over rusted railing and delivers sharp spanks over windbreaker' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】裤子拉下，手抓冷金属', image_prompt: 'Vertical three-quarter rear low-angle wide shot, pants pulled down, her hands gripping cold metal' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后激烈插入，探身向边缘，一手拉头发一手轻掐喉咙', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her roughly from behind while she leans far over edge, one hand in her hair, other lightly choking' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 抬腿】抬高一腿站姿激烈插入', image_prompt: 'Vertical side medium low-angle shot, high-angle shot looking down at waves, woman one leg raised high, man slamming into her standing' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 举起】转身举起双腿，危险悬空站姿插入栏杆', image_prompt: 'Vertical over-the-shoulder wide shot, he spins her around, lifts both legs and fucks her against railing in risky suspended hold' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】指节发白抓栏杆，手抓喉咙', image_prompt: 'Vertical three-quarter front medium wide shot, her knuckles white on railing and his grip on her throat' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到她脸上和口中，精液被海风吹散', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her face and open mouth, cum blown sideways by sea wind' },
    ]
  },
  {
    id: 'subway_tunnel',
    title: 'Underground Pedestrian Tunnel',
    titleZh: '地下通道瓷砖墙',
    category: '废弃工业',
    description: '地下通道瓷砖墙中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty underground pedestrian tunnel at night, white tiled walls, flickering fluorescent lights, wet floor, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿短款风衣和黑色打底裤，男人穿皮夹克，推到瓷砖墙上', image_prompt: 'Vertical full-body front wide establishing shot, woman in short trench coat and black tights, man in leather jacket pins her hard against tiled wall' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 按手】双手举高按住，粗暴亲吻，风衣仍扣着', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips both her wrists above her head and kisses her brutally, coat still closed' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 打臀】转身，隔着打底裤不停打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he turns her around and spanks her repeatedly over tights' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撕裤】打底裤在阴部撕开，仍非全裸', image_prompt: 'Vertical three-quarter rear low-angle wide shot, tights ripped open at crotch, still no full nudity' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】站姿激烈后入，保持双手按在瓷砖上', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man fucks her hard in standing rear entry while keeping her wrists pinned to tiles' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 跪地】跪在湿地砖上，身后粗暴跪姿后入，手抓头发', image_prompt: 'Vertical side medium low-angle shot, he drops her to her knees on wet floor and takes her from behind in rough kneeling doggy, hand in her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 压地】脸贴在冰冷瓷砖上，全身重量压入，手按脖子', image_prompt: 'Vertical over-the-shoulder wide shot, woman face down on cold tiles, man full-weight prone bone with hand pressing her neck' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】脸颊压在湿瓷砖上，手指插入她卷发', image_prompt: 'Vertical three-quarter front medium wide shot, her cheek against wet tiles and his fingers in her curly hair' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和脊柱根部，精液混合湿地砖', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and base of her spine, cum mixing with wet floor' },
    ]
  },
  {
    id: 'signal_tower',
    title: 'Abandoned Signal Tower',
    titleZh: '山顶废弃信号塔',
    category: '废弃工业',
    description: '山顶废弃信号塔中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, abandoned radio signal tower on mountain peak at night, metal lattice structure, strong wind, distant city lights, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿厚大衣和靴子，男人穿黑色夹克，推到金属格子结构前', image_prompt: 'Vertical full-body front wide establishing shot, woman in heavy coat and boots, man in dark jacket forces her against metal lattice' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 绑缚】用塔上绳索将双手松松绑在金属管上，全身着装', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man uses length of rope from tower to loosely bind her wrists to metal bar, still fully clothed' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 打绑】被绑状态下隔着大衣狠打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he spanks her hard over coat while she is bound' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】大衣打开，裤子拉下，绑着的双手抓冷金属', image_prompt: 'Vertical three-quarter rear low-angle wide shot, coat opened, pants pulled down, her bound hands gripping cold metal' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入被绑在格子上的她，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind while she is tied to lattice, rough standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 变姿】抬高一腿站姿变化，仍用绳索如缰绳', image_prompt: 'Vertical side medium low-angle shot, he lifts one leg high and fucks her in standing variation, still using rope as a leash' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 深弯】深弯身体在金属上，激烈插入拉绳索', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent deeply against metal, man slamming into her while pulling rope' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】绳索勒入手腕和她在风中飘扬的发丝', image_prompt: 'Vertical three-quarter front medium wide shot, rope digging into her wrists and her wind-blown hair' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和金属管，精液沿格子滴落', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and metal bar, cum dripping down lattice' },
    ]
  },
  {
    id: 'drainage_canal',
    title: 'Concrete Drainage Canal',
    titleZh: '河边混凝土排水渠',
    category: '废弃工业',
    description: '河边混凝土排水渠中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, dry concrete drainage canal by river at night, steep walls, graffiti, dim moonlight, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿帽衫和牛仔裤，男人穿黑色夹克，推下到倾斜混凝土上', image_prompt: 'Vertical full-body front wide establishing shot, woman in hoodie and jeans, man in black jacket pushes her down onto sloping concrete' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】抓头发粗暴亲吻，全身着装', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair and forces rough clothed kiss, both still dressed' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按地】双手按在混凝土上举高，摩擦她', image_prompt: 'Vertical side profile low-angle medium shot, he pins both her wrists to concrete above her head and grinds against her' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 打臀】牛仔裤拉下，光屁股上狠狠一巴掌', image_prompt: 'Vertical three-quarter rear low-angle wide shot, jeans yanked down, sharp spank on her bare skin' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】传教士在倾斜混凝土上，激烈插入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man spreads her legs and fucks her hard in missionary on sloping concrete' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 翻转】翻身四肢着地，激烈后入不停打屁股', image_prompt: 'Vertical side medium low-angle shot, he flips her onto all fours and takes her in aggressive doggy while continuously spanking' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 压地】脸贴在混凝土上，全身重量压入，手按后颈', image_prompt: 'Vertical over-the-shoulder wide shot, woman face down against concrete, man full-weight prone bone with hand on back of her neck' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】脸颊压在粗糙混凝土上，手指插入她卷发', image_prompt: 'Vertical three-quarter front medium wide shot, her cheek against rough concrete and his fingers in her curly hair' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和混凝土表面，精液沿斜面流下', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and concrete surface, cum sliding down slope' },
    ]
  },
  {
    id: 'cooling_tower',
    title: 'Abandoned Cooling Tower',
    titleZh: '废弃工厂冷却塔内部',
    category: '废弃工业',
    description: '废弃工厂冷却塔内部中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, inside abandoned industrial cooling tower at night, circular concrete walls, high ceiling, single beam of light from above, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿工装外套和工装裤，男人穿黑色衬衫，推到弧形水泥墙前', image_prompt: 'Vertical full-body front wide establishing shot, woman in work jacket and cargo pants, man in black shirt shoves her against curved concrete wall' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 按手】双手举高按住，粗暴亲吻，外套仍在', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips both her wrists high and kisses her brutally, jacket still on' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 打臀】转身，隔着工装裤狠狠打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he turns her around and delivers hard spanks over cargo pants' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】工装裤拉下，双手仍被按着', image_prompt: 'Vertical three-quarter rear low-angle wide shot, pants pulled down, her hands still pinned' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】站姿激烈后入，保持双手锁在头顶', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man fucks her hard in standing rear entry while keeping her wrists locked above her head' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 跪地】跪地，身后粗暴跪姿后入，手拉头发', image_prompt: 'Vertical side medium low-angle shot, he drops her to her knees and takes her from behind in rough kneeling doggy, hand pulling her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 压地】全身贴在灰尘地面上，全身重量压入，手按脖子', image_prompt: 'Vertical over-the-shoulder wide shot, woman fully prone on dusty floor, man full-weight prone bone with hand pressing her neck' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】水泥灰尘在她皮肤上，拳头插入她发间', image_prompt: 'Vertical three-quarter front medium wide shot, concrete dust on her skin and his fist in her hair' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到她脸上和舌头上，精液滴落灰尘地面', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her face and tongue, cum dripping onto dusty floor' },
    ]
  },
  {
    id: 'wind_turbine',
    title: 'Wind Turbine Base',
    titleZh: '山顶风车基座',
    category: '废弃工业',
    description: '山顶风车基座中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, base of large wind turbine on remote hill at night, metal structure, strong wind, distant lights, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿长款大衣和靴子，男人穿黑色夹克，推到巨大金属基座前', image_prompt: 'Vertical full-body front wide establishing shot, woman in long coat and boots, man in dark jacket forces her against massive metal base' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 咬肩】拉回头发狠咬她肩膀，隔着大衣', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man yanks her hair back hard and bites her shoulder over the coat' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 绑缚】用皮带将双手绑在金属支撑上，全身着装', image_prompt: 'Vertical side profile low-angle medium shot, he uses belt to bind her wrists behind metal support, still fully clothed' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 打臀】大衣打开，裤子拉下，狠狠打屁股', image_prompt: 'Vertical three-quarter rear low-angle wide shot, coat opened, pants pulled down, several hard spanks' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入被绑在金属上的她，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind while she is bound to metal, rough standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 举起】抬起双腿，悬空站姿插入', image_prompt: 'Vertical side medium low-angle shot, he lifts both her legs and fucks her in suspended standing position against structure' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 横梁】弯折在低金属横梁上，激烈插入拉皮带', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over lower metal beam, man pounding her while pulling belt' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】皮带勒入手腕和她在风中飘扬的发丝', image_prompt: 'Vertical three-quarter front medium wide shot, belt around her wrists and her hair whipping in the wind' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到她脸上和口中，精液被强风吹散', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her face and open mouth, cum caught by strong wind' },
    ]
  },
  {
    id: 'mine_entrance',
    title: 'Abandoned Mine Entrance',
    titleZh: '废弃矿洞入口',
    category: '废弃工业',
    description: '废弃矿洞入口中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, entrance of abandoned mine tunnel at night, rough rock walls, wooden support beams, dim lantern light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿厚夹克和牛仔裤，男人穿黑色大衣，推到木支撑梁前', image_prompt: 'Vertical full-body front wide establishing shot, woman in heavy jacket and jeans, man in dark coat pushes her against wooden support beam' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧捏下巴粗暴亲吻，夹克仍扣着', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her jaw hard and forces rough clothed kiss, jacket still closed' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按梁】转身按在梁上，双手举高，隔着牛仔裤打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he spins her around, pins her wrists to beam and spanks her over jeans' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】牛仔裤拉下，保持按手', image_prompt: 'Vertical three-quarter rear low-angle wide shot, jeans yanked down, he keeps her wrists locked' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入，手抵粗糙木头，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind while forcing her hands against rough wood, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 抬腿】抬高一腿激烈插入，拉头发', image_prompt: 'Vertical side medium low-angle shot, he lifts one leg high and fucks her hard against beam, other hand pulling her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 木箱】弯折在低矮木箱上，激烈后入不停打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over low wooden crate, man pounding her in doggy while delivering continuous spanks' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】脸颊压在粗糙木头上，拳头插入她卷发', image_prompt: 'Vertical three-quarter front medium wide shot, her cheek against rough wood and his fist in her curly hair' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和屁股，精液滴落灰尘矿地', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and top of her ass, cum dripping onto dusty mine floor' },
    ]
  },
  // ═══════════════════════════════════════════════════════════════════════════
  // 分类：运动健身场景（10个）
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'gym_weightlifting',
    title: 'Night Gym Weight Area',
    titleZh: '深夜健身房举重区',
    category: '运动健身',
    description: '深夜健身房举重区中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty commercial gym at night, rubber flooring, weight racks, single overhead light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 训练】女人穿运动背心和紧身裤，男人穿无袖训练衫，按在深蹲架上', image_prompt: 'Vertical full-body front wide establishing shot, woman in tight sports bra and leggings, man in sleeveless training shirt pins her against squat rack' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】捏住她下巴粗暴亲吻，全身运动装', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her jaw and forces rough clothed kiss, both still in full gym clothes' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按架】转身按在金属架上，隔着紧身裤狠打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he spins her around, pins her wrists to metal bar and spanks her hard over leggings' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】紧身裤拉下，保持按手在架上', image_prompt: 'Vertical three-quarter rear low-angle wide shot, leggings pulled down, he keeps her wrists locked on rack' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入，她抓着深蹲架，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind while she grips squat rack, rough standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 抬腿】抬高一腿到哑铃凳上激烈插入，拉头发', image_prompt: 'Vertical side medium low-angle shot, he lifts one of her legs high onto weight bench and fucks her hard, hand pulling her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 凳上】弯折在哑铃凳上，激烈后入不停打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over weight bench, man pounding her in doggy while delivering sharp spanks' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】手抓金属架，拳头插入她卷发', image_prompt: 'Vertical three-quarter front medium wide shot, her hands gripping metal and his fist in her curly hair' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和屁股，精液滴落橡胶地板', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and top of her ass, cum dripping onto rubber floor' },
    ]
  },
  {
    id: 'yoga_studio',
    title: 'Empty Yoga Studio',
    titleZh: '空瑜伽教室镜墙',
    category: '运动健身',
    description: '空瑜伽教室镜墙中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty yoga studio at night, full wall mirrors, wooden floor, soft dim lights, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 瑜伽】女人穿瑜伽上衣和高腰紧身裤，男人穿黑色训练裤，推到镜墙前', image_prompt: 'Vertical full-body front wide establishing shot, woman in fitted yoga top and high-waisted leggings, man in black training pants pushes her against mirror wall' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】拉回头发粗暴亲吻，全身瑜伽装', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man yanks her hair back and forces deep clothed kiss, both fully dressed in yoga wear' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按镜】双手举高按在镜子上，摩擦她', image_prompt: 'Vertical side profile low-angle medium shot, he pins both her wrists high against mirror and grinds against her' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 打臀】紧身裤拉下，镜中反射打屁股', image_prompt: 'Vertical three-quarter rear low-angle wide shot, leggings yanked down, several hard spanks reflected in mirror' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入，手按镜面，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind while she presses hands to mirror, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 举起】抬起双腿，悬空站姿插入在镜前', image_prompt: 'Vertical side medium low-angle shot, he lifts both her legs and fucks her against mirror in suspended standing position' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 四肢】四肢着地木地板上，激烈后入拉头发', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours on wooden floor, man behind her in aggressive doggy while pulling her hair' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】脸贴镜子，手轻掐喉咙', image_prompt: 'Vertical three-quarter front medium wide shot, her face against mirror and his hand around her throat lightly' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和镜面，精液沿玻璃流下', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and mirror surface, cum sliding down glass' },
    ]
  },
  {
    id: 'basketball_court',
    title: 'Indoor Basketball Court',
    titleZh: '室内篮球场中圈',
    category: '运动健身',
    description: '室内篮球场中圈中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty indoor basketball court at night, polished wooden floor, single court light, basketball hoop in background, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 打球】女人穿 oversized 篮球球衣和短裤，男人穿背心，按在篮板杆下', image_prompt: 'Vertical full-body front wide establishing shot, woman in oversized basketball jersey and shorts, man in tank top pins her against padded wall under hoop' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】抓头发粗暴亲吻，球衣仍在', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair and forces rough clothed kiss, jersey still on' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按板】转身按在板上，双手举高，隔着短裤打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he turns her around, pins her wrists above her head and spanks her over shorts' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】短裤拉下，保持按手', image_prompt: 'Vertical three-quarter rear low-angle wide shot, shorts pulled down, he keeps her wrists locked' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后激烈插入，面向垫板，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her hard from behind while she faces padded wall, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 传教士】落地传教士，腿抬高', image_prompt: 'Vertical side medium low-angle shot, he drops her to wooden floor and takes her in missionary with her legs pushed high' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 四肢】四肢着地激烈后入不停打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours on court, man pounding her in doggy while continuously spanking' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】脸颊压在抛光木地板上，手指插入她卷发', image_prompt: 'Vertical three-quarter front medium wide shot, her cheek against polished wood and his fingers in her curly hair' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和球场地板，灯光下可见', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and court floor, cum visible under single light' },
    ]
  },
  {
    id: 'pool_changing_room',
    title: 'Pool Changing Room',
    titleZh: '游泳馆更衣室长椅',
    category: '运动健身',
    description: '游泳馆更衣室长椅中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty swimming pool changing room at night, wooden benches, metal lockers, humid air, fluorescent lights, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 更衣】女人穿薄帽衫和游泳短裤，男人穿训练短裤，推到长木凳上', image_prompt: 'Vertical full-body front wide establishing shot, woman in thin hoodie and swim shorts, man in training shorts pushes her onto long wooden bench' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧捏下巴粗暴亲吻，全身着装', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her jaw hard and forces rough clothed kiss, both still dressed' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按凳】双手按在凳上举高，摩擦她', image_prompt: 'Vertical side profile low-angle medium shot, he pins both her wrists to bench above her head and grinds against her' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】短裤拉下，光屁股上狠狠一巴掌', image_prompt: 'Vertical three-quarter rear low-angle wide shot, shorts yanked down, sharp spank on her skin' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】传教士在木凳上，激烈插入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man spreads her legs and fucks her hard in missionary on wooden bench' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 翻转】翻身四肢着地在凳上，激烈后入拉头发', image_prompt: 'Vertical side medium low-angle shot, he flips her onto all fours on bench and takes her in aggressive doggy while pulling her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 压凳】脸趴在凳上，全身重量压入，手按脖子', image_prompt: 'Vertical over-the-shoulder wide shot, woman face down on bench, man full-weight prone bone with hand pressing her neck' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】脸压在木头上，拳头插入她卷发', image_prompt: 'Vertical three-quarter front medium wide shot, her face against wood and his fist in her curly hair' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和木凳，精液沿木条滴落', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and wooden bench, cum dripping between slats' },
    ]
  },
  {
    id: 'dance_studio',
    title: 'Dance Studio Barre',
    titleZh: '舞蹈教室把杆镜前',
    category: '运动健身',
    description: '舞蹈教室把杆镜前中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty dance studio at night, ballet barre, full wall mirrors, wooden floor, soft side lighting, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 舞蹈】女人穿舞蹈上衣和紧身裤，男人穿黑色衬衫，推到把杆前', image_prompt: 'Vertical full-body front wide establishing shot, woman in tight dance top and leggings, man in black shirt forces her against ballet barre' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】拉回头发粗暴亲吻，全身舞蹈装', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man yanks her hair back and forces deep clothed kiss, both in dance wear' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按杆】双手按在把杆上，隔着紧身裤狠打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists to barre and spanks her hard over leggings' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】紧身裤拉下，手仍抓着把杆', image_prompt: 'Vertical three-quarter rear low-angle wide shot, leggings pulled down, her hands still gripping barre' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入，她抓着把杆，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind while she holds barre, rough standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 抬杆】抬高一腿到把杆上激烈插入，手轻掐喉咙', image_prompt: 'Vertical side medium low-angle shot, he lifts one leg high onto barre and fucks her hard, hand around her throat lightly' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 弯杆】深弯身体在把杆上，激烈插入不停打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent deeply over barre, man pounding her while delivering continuous spanks' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】镜中反射和她手插入卷发', image_prompt: 'Vertical three-quarter front medium wide shot, her reflection in mirror and his hand in her curly hair' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和把杆，精液滴落木地板', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and barre, cum dripping onto wooden floor' },
    ]
  },
  {
    id: 'climbing_gym',
    title: 'Indoor Climbing Gym',
    titleZh: '室内攀岩馆岩壁',
    category: '运动健身',
    description: '室内攀岩馆岩壁中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty indoor climbing gym at night, colorful climbing holds, thick safety mats, single overhead light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 攀岩】女人穿攀岩背心和紧身裤，男人穿运动衫，推到攀岩墙前', image_prompt: 'Vertical full-body front wide establishing shot, woman in climbing tank top and tight pants, man in sports shirt pins her against climbing wall' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】抓头发粗暴亲吻，全身攀岩装', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair and forces rough clothed kiss, both still in climbing gear' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按岩】强迫手抓高支点，隔着裤子打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he forces her hands onto high holds and spanks her over pants' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】紧身裤拉下，仍抓着支点', image_prompt: 'Vertical three-quarter rear low-angle wide shot, pants pulled down, she keeps gripping holds' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入，她挂着支点上，站姿后入在墙前', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind while she hangs onto holds, rough standing rear entry against wall' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 举起】抬起双腿，悬空站姿插入在攀岩墙前', image_prompt: 'Vertical side medium low-angle shot, he lifts both her legs and fucks her in suspended position against climbing wall' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 垫上】四肢着地在厚垫上，激烈后入拉头发', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours on thick mat, man behind her in aggressive doggy while pulling her hair' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】手指抓支点，手轻掐喉咙', image_prompt: 'Vertical three-quarter front medium wide shot, her fingers gripping a hold and his hand around her throat' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和安全垫，精液可见在厚泡沫上', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and safety mat, cum visible on thick foam' },
    ]
  },
  {
    id: 'boxing_gym',
    title: 'Boxing Gym Heavy Bag',
    titleZh: '拳击馆沙袋区',
    category: '运动健身',
    description: '拳击馆沙袋区中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty boxing gym at night, heavy punching bags, wooden floor, single hanging light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 拳击】女人穿运动背心和拳击短裤，男人穿背心，推到沙袋前', image_prompt: 'Vertical full-body front wide establishing shot, woman in sports bra and boxing shorts, man in tank top pushes her against heavy punching bag' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧捏下巴粗暴亲吻，全身运动装', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her jaw hard and forces rough clothed kiss, both in gym clothes' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按袋】转身按在袋上，双手举高在袋链上，隔着短裤打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he spins her around, pins her wrists high on bag chain and spanks her over shorts' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】短裤拉下，保持按手', image_prompt: 'Vertical three-quarter rear low-angle wide shot, shorts yanked down, he keeps her wrists locked' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入，她抓着沙袋，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind while she grips bag, rough standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 传教士】落地传教士，腿抬高，手抓头发', image_prompt: 'Vertical side medium low-angle shot, he drops her to floor and takes her in missionary with legs pushed high, hand in her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 四肢】四肢着地在沙袋旁，激烈后入不停打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours next to bag, man pounding her in doggy while continuously spanking' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】脸压在皮沙袋上，拳头插入她卷发', image_prompt: 'Vertical three-quarter front medium wide shot, her face against leather bag and his fist in her curly hair' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和木地板，精液滴落沙袋旁', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and wooden floor, cum dripping near bag' },
    ]
  },
  {
    id: 'hotel_gym',
    title: 'Hotel Gym Treadmill',
    titleZh: '酒店健身房跑步机旁',
    category: '运动健身',
    description: '酒店健身房跑步机旁中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty hotel gym at night, treadmills, large mirrors, soft carpet, dim lighting, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 健身】女人穿运动背心和紧身裤，男人穿训练衫，推到跑步机控制台前', image_prompt: 'Vertical full-body front wide establishing shot, woman in tight sports top and leggings, man in training shirt pins her against treadmill console' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】拉回头发粗暴亲吻，全身着装', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man yanks her hair back and forces deep clothed kiss, both fully dressed' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按台】双手按在控制台上，隔着紧身裤狠打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins both her wrists to console and spanks her hard over leggings' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】紧身裤拉下，手仍按在机器上', image_prompt: 'Vertical three-quarter rear low-angle wide shot, leggings pulled down, her hands still on machine' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入，她抓着跑步机，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind while she grips treadmill, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 抬腿】抬高一腿到跑步带上激烈插入，手轻掐喉咙', image_prompt: 'Vertical side medium low-angle shot, he lifts one leg high onto treadmill belt and fucks her hard, hand around her throat lightly' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 弯机】弯折在机器上，激烈插入不停打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over machine, man pounding her while delivering sharp spanks' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】镜中反射和她手插入卷发', image_prompt: 'Vertical three-quarter front medium wide shot, her reflection in gym mirror and his hand in her curly hair' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和跑步机表面，精液沿塑料流下', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and treadmill surface, cum sliding down plastic' },
    ]
  },
  {
    id: 'home_gym',
    title: 'Private Home Gym',
    titleZh: '私人家用健身房',
    category: '运动健身',
    description: '私人家用健身房中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, private home gym at night, rubber mats, dumbbell rack, single floor lamp, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 健身】女人穿运动背心和单车短裤，男人穿黑色背心，推到厚橡胶垫上', image_prompt: 'Vertical full-body front wide establishing shot, woman in crop top and biker shorts, man in black tank top pushes her onto thick rubber mat' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】抓头发粗暴亲吻，全身运动装', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair and forces rough clothed kiss, both still in gym clothes' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按垫】双手举高按在垫上，摩擦她', image_prompt: 'Vertical side profile low-angle medium shot, he pins both her wrists above her head on mat and grinds against her' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 打臀】短裤拉下，留下红印', image_prompt: 'Vertical three-quarter rear low-angle wide shot, shorts yanked down, sharp spank leaving a red mark' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】传教士在橡胶垫上，激烈插入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man spreads her legs and fucks her hard in missionary on rubber mat' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 翻转】翻身四肢着地，激烈后入拉头发', image_prompt: 'Vertical side medium low-angle shot, he flips her onto all fours and takes her in aggressive doggy while pulling her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 压垫】脸趴在垫上，全身重量压入，手按脖子', image_prompt: 'Vertical over-the-shoulder wide shot, woman face down on mat, man full-weight prone bone with hand pressing her neck' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】脸颊压在橡胶上，手指插入她卷发', image_prompt: 'Vertical three-quarter front medium wide shot, her cheek against rubber and his fingers in her curly hair' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和垫上，地板灯下可见', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and mat, thick cum visible under floor lamp' },
    ]
  },
  {
    id: 'locker_room',
    title: 'Sports Locker Room',
    titleZh: '体育馆更衣室长柜',
    category: '运动健身',
    description: '体育馆更衣室长柜中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, CRITICAL CLOTHING LOCK: the woman wears the EXACT SAME dark grey team hoodie with white sleeve stripes AND the EXACT SAME dark grey athletic shorts in EVERY SINGLE panel from panel 1 through panel 9 — same dark grey color, same white stripes on sleeves, same shorts cut, no dress, no gown, no skirt, no trench coat, no denim shorts, no lingerie, no naked breasts appearing before panel 4 — clothing only becomes partially disheveled mid-storyboard when the man pulls the hoodie up to expose her midriff and pulls the shorts down to her thighs during the rougher panels, the man wears the EXACT SAME black sleeveless basketball jersey with white number print AND the EXACT SAME black basketball shorts in EVERY panel — same jersey, same shorts, never shirtless before panel 5, never naked before panel 5, empty sports locker room at night, metal lockers, wooden benches, fluorescent lights, humid air, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 更衣】女人穿球队帽衫和短裤，男人穿运动球衣，推到一排金属储物柜前', image_prompt: 'Vertical full-body front wide establishing shot, woman in team hoodie and shorts, man in sports jersey pins her against row of metal lockers' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧捏下巴粗暴亲吻，全身着装', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her jaw hard and forces rough clothed kiss, both still dressed' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按柜】转身按在柜上，双手举高，隔着短裤打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he turns her around, pins her wrists high on lockers and spanks her over shorts' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】短裤拉下，保持按手在金属上', image_prompt: 'Vertical three-quarter rear low-angle wide shot, shorts pulled down, he keeps her wrists locked against metal' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入，她按在储物柜上，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind while she presses against lockers, rough standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 凳上】落地木凳上传教士，腿抬高，手抓头发', image_prompt: 'Vertical side medium low-angle shot, he drops her onto wooden bench and takes her in missionary with legs high, hand in her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 四肢】四肢着地在凳上，激烈后入不停打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours on bench, man pounding her in doggy while continuously spanking' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】脸压在冷金属储物柜上，拳头插入她卷发', image_prompt: 'Vertical three-quarter front medium wide shot, her face against cold metal locker and his fist in her curly hair' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和木凳，精液滴落地板', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and wooden bench, cum dripping onto floor' },
    ]
  },
  // ═══════════════════════════════════════════════════════════════════════════
  // 分类：猎奇特奇场景（10个）
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'aquarium_night',
    title: 'Abandoned Aquarium',
    titleZh: '废弃水族馆巨型鱼缸前',
    category: '猎奇特奇',
    description: '废弃水族馆巨型鱼缸前中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, abandoned aquarium at night, huge empty glass tanks, blue residual lighting, cracked tiles, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿薄黑风衣和裙子，男人穿黑色夹克，推到巨大空鱼缸玻璃前', image_prompt: 'Vertical full-body front wide establishing shot, woman in thin black coat and skirt, man in dark jacket pushes her against massive empty fish tank glass' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧抓头发粗暴亲吻，蓝光映在脸上', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair hard and forces rough clothed kiss, blue light reflecting on their faces' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按玻】双手举高按在冷玻璃上，隔着裙子打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins both her wrists high on cold glass and spanks her over skirt' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩裙】裙子掀到腰间，内裤拨到一边，手仍按在缸上', image_prompt: 'Vertical three-quarter rear low-angle wide shot, skirt flipped up, underwear pushed aside, her hands still pressed to tank' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入，面向空鱼缸，蓝光映肤', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind while she faces empty tank, standing rear entry, blue glow on skin' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 抬腿】抬高一腿抵在玻璃上激烈插入，手轻掐喉咙', image_prompt: 'Vertical side medium low-angle shot, he lifts one leg high against glass and fucks her hard, hand around her throat lightly' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 展台】弯折在低展示台上，激烈后入拉头发', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over low display platform, man pounding her in doggy while pulling her hair' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】脸颊压在冷玻璃上，空无水鱼缸在背景', image_prompt: 'Vertical three-quarter front medium wide shot, her cheek against cold glass and the empty blue waterless tank behind' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和玻璃表面，精液沿缸流下', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and glass surface, cum sliding down tank' },
    ]
  },
  {
    id: 'planetarium',
    title: 'Planetarium Dome',
    titleZh: '天文馆穹顶之下',
    category: '猎奇特奇',
    description: '天文馆穹顶之下中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty planetarium dome at night, projected fake stars still glowing, dark seating, single red emergency light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿长款大衣和靴子，男人穿黑色衬衫，在星空穹顶下按在斜坡座位上', image_prompt: 'Vertical full-body front wide establishing shot, woman in long coat and boots, man in black shirt forces her down onto sloped seating under star dome' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】拉回头发粗暴亲吻，假星映在她眼中', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man yanks her hair back and forces deep clothed kiss, fake stars reflecting in her eyes' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按座】双手举高按在座位上，隔着大衣狠打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists above her head on seat and spanks her hard over coat' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 打开】大衣打开，裤子拉下，星投影缓缓移动', image_prompt: 'Vertical three-quarter rear low-angle wide shot, coat opened, pants pulled down, star projections moving slowly above' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】传教士在天文馆座位上，激烈插入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man spreads her legs and fucks her hard in missionary on planetarium seat' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 翻转】翻身四肢着地在座位间，激烈后入拉头发', image_prompt: 'Vertical side medium low-angle shot, he flips her onto all fours between rows and takes her in aggressive doggy while pulling her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 仰望】仰望穹顶，脸压座位，全身重量压入', image_prompt: 'Vertical over-the-shoulder wide shot, high-angle shot looking up at dome, woman face down, man full-weight prone bone with hand on her neck' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】脸压在座位上，发光假星座在头顶', image_prompt: 'Vertical three-quarter front medium wide shot, her face against seat and the glowing fake constellations above' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和黑暗座位，红光下可见', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and dark seat, cum under red emergency light' },
    ]
  },
  {
    id: 'wax_museum',
    title: 'Wax Museum Hall',
    titleZh: '蜡像馆封闭展厅',
    category: '猎奇特奇',
    description: '蜡像馆封闭展厅中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, closed wax museum hall at night, rows of motionless wax figures, dim spotlight, dusty floor, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿短款风衣和打底裤，男人穿黑色大衣，按在蜡像历史人物上', image_prompt: 'Vertical full-body front wide establishing shot, woman in short trench coat and tights, man in dark coat pins her against wax historical figure' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧捏下巴粗暴亲吻，蜡像在旁空白凝视', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her jaw hard and forces rough clothed kiss, wax faces staring blankly nearby' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按台】转身按在展示台上，双手举高，隔着打底裤打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he turns her around, pins her wrists to display platform and spanks her over tights' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撕裤】打底裤撕开，强迫她面对一排蜡像', image_prompt: 'Vertical three-quarter rear low-angle wide shot, tights ripped open, she is forced to face a row of wax figures' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入，她抓着平台边缘，站姿后入在蜡像间', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind while she grips platform edge, standing rear entry among wax statues' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 举起】抬起双腿，悬空站姿插入在展示台旁', image_prompt: 'Vertical side medium low-angle shot, he lifts both her legs and fucks her against display, hand in her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 四肢】四肢着地在灰尘地面上，激烈后入不停打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours on dusty floor, man behind her in doggy while continuously spanking' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她的脸和背景空白蜡像', image_prompt: 'Vertical three-quarter front medium wide shot, her face and a blank wax face in the background' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和灰尘展示台，精液滴落蜡像鞋旁', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and dusty platform, cum next to a wax shoe' },
    ]
  },
  {
    id: 'greenhouse_night',
    title: 'Tropical Greenhouse Night',
    titleZh: '热带植物温室深夜',
    category: '猎奇特奇',
    description: '热带植物温室深夜中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, locked tropical greenhouse at night, giant leaves, humid air, soft green grow lights, mist, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿轻薄雨衣和短裤，男人穿深色衬衫，推到温室内粗大树干前', image_prompt: 'Vertical full-body front wide establishing shot, woman in light raincoat and shorts, man in dark shirt pushes her against thick tropical tree trunk inside greenhouse' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】拉回头发粗暴亲吻，巨大树叶环绕', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man yanks her hair and forces rough clothed kiss, giant leaves surrounding them' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按树】双手举高按在树干上，隔着短裤打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists high on trunk and spanks her over shorts' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】短裤拉下，雾气贴肤', image_prompt: 'Vertical three-quarter rear low-angle wide shot, shorts pulled down, mist clinging to her skin' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在树干上，站姿后入在巨大树叶间', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against trunk, standing rear entry among huge leaves' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 抬腿】抬高一腿激烈插入，手轻掐喉咙', image_prompt: 'Vertical side medium low-angle shot, he lifts one leg high and fucks her hard, hand lightly around her throat' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 湿地】四肢着地在湿泥小径上，激烈后入拉头发', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours on wet soil path, man pounding her in doggy while pulling her hair' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】脸压在大树叶上，水滴在叶面', image_prompt: 'Vertical three-quarter front medium wide shot, her face against a giant leaf and water droplets' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到大树叶上，精液混入温室雾气', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and a large leaf, cum mixing with greenhouse mist' },
    ]
  },
  {
    id: 'restricted_library',
    title: 'Restricted Library Section',
    titleZh: '旧图书馆禁书区',
    category: '猎奇特奇',
    description: '旧图书馆禁书区中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, restricted section of old library at night, tall wooden shelves, single desk lamp, dust in air, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿长款开衫和裙子，男人穿深色毛衣，按在高书架上', image_prompt: 'Vertical full-body front wide establishing shot, woman in long cardigan and skirt, man in dark sweater pins her against tall bookshelf' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧抓头发粗暴亲吻，旧书环绕', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair hard and forces deep clothed kiss, old books surrounding them' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按架】强迫手抓高书架，隔着裙子打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he forces her hands onto high shelves and spanks her over skirt' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩裙】裙子掀到腰间，内裤拨到一边', image_prompt: 'Vertical three-quarter rear low-angle wide shot, skirt flipped up, underwear pushed aside' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入，她抓着书架，站姿后入在书架间', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind while she grips shelves, standing rear entry between bookcases' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 抬起】抬起到阅读桌上传教士，腿抬高，手抓头发', image_prompt: 'Vertical side medium low-angle shot, he lifts her onto reading table and fucks her in missionary with legs high, hand in her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 弯桌】弯折在桌上，激烈插入不停打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over table, man pounding her while delivering sharp spanks' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】脸压在旧书脊上，拳头插入她卷发', image_prompt: 'Vertical three-quarter front medium wide shot, her face against old book spines and his fist in her curly hair' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和木桌上，精液滴落翻开的书旁', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and wooden table, cum next to open books' },
    ]
  },
  {
    id: 'operating_room',
    title: 'Abandoned Operating Room',
    titleZh: '废弃手术室无影灯下',
    category: '猎奇特奇',
    description: '废弃手术室无影灯下中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, abandoned hospital operating theater at night, old surgical table, single broken operating light, green tiles, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿薄款医院外套和裤子，男人穿黑色衬衫，推到旧手术台上', image_prompt: 'Vertical full-body front wide establishing shot, woman in thin hospital-style coat and pants, man in dark shirt pushes her onto old surgical table' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧捏下巴粗暴亲吻，在闪烁的绿光下', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her jaw hard and forces rough clothed kiss under broken light' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按台】双手按在手术台边缘，隔着裤子打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins both her wrists to table edges and spanks her over pants' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】裤子拉下，手术灯投下刺目阴影', image_prompt: 'Vertical three-quarter rear low-angle wide shot, pants yanked down, operating light casting harsh shadows' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】传教士在手术台上，激烈插入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man spreads her legs and fucks her hard in missionary on surgical table' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 翻转】翻身四肢着地在台上，激烈后入拉头发', image_prompt: 'Vertical side medium low-angle shot, he flips her onto all fours on table and takes her in aggressive doggy while pulling her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 灯影】从破碎灯下俯望，脸压台面，全身重量压入', image_prompt: 'Vertical over-the-shoulder wide shot, high-angle shot from broken light, woman face down, man full-weight prone bone' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】脸压在冷金属台上，绿瓷砖墙在背景', image_prompt: 'Vertical three-quarter front medium wide shot, her face against cold metal table and green tiled walls' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和金属台面，刺目灯光下可见', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and metal table surface, cum under single harsh light' },
    ]
  },
  {
    id: 'mirror_maze',
    title: 'Mirror Maze Center',
    titleZh: '镜迷宫中心',
    category: '猎奇特奇',
    description: '镜迷宫中心中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty mirror maze attraction at night, endless reflections, dim colored lights, glass floors, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿短款夹克和打底裤，男人穿黑色衬衫，按在大镜子上', image_prompt: 'Vertical full-body front wide establishing shot, woman in short jacket and tights, man in black shirt pins her against full-length mirror' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】拉回头发粗暴亲吻，无限反射环绕', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man yanks her hair and forces rough clothed kiss, infinite reflections surrounding them' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按镜】双手举高按在镜子上，隔着打底裤打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists high on mirror and spanks her over tights' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撕裤】打底裤撕开，无数镜中影像可见', image_prompt: 'Vertical three-quarter rear low-angle wide shot, tights ripped, countless mirrored versions of them visible' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入，她按在镜子上，站姿后入无限反射', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind while she presses against mirror, standing rear entry with endless reflections' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 举起】抬起双腿，悬空站姿插入在玻璃前，手轻掐喉咙', image_prompt: 'Vertical side medium low-angle shot, he lifts both legs and fucks her against glass, hand lightly choking' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 玻璃】四肢着地在玻璃地板上，激烈后入反射倍增', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours on glass floor, man behind her in doggy, reflections multiplying' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她的脸和无限镜中脸', image_prompt: 'Vertical three-quarter front medium wide shot, her face and the infinite mirrored faces' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和镜子上，精液无限反射', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and mirror, cum reflected endlessly' },
    ]
  },
  {
    id: 'clock_tower',
    title: 'Old Clock Tower Gears',
    titleZh: '老式钟楼齿轮间',
    category: '猎奇特奇',
    description: '老式钟楼齿轮间中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, inside old clock tower at night, giant brass gears, wooden beams, moonlight through clock face, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿长款大衣和靴子，男人穿黑色夹克，推到巨大静止齿轮前', image_prompt: 'Vertical full-body front wide establishing shot, woman in long coat and boots, man in dark jacket forces her against massive stationary gear' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧抓头发粗暴亲吻，巨大齿轮环绕', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair hard and forces deep clothed kiss, giant gears surrounding them' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按齿】双手按在齿轮齿上，隔着大衣打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists to gear teeth and spanks her over coat' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 打开】大衣打开，裤子拉下，月光斜射场景', image_prompt: 'Vertical three-quarter rear low-angle wide shot, coat opened, pants pulled down, moonlight cutting across scene' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在齿轮上，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against gear, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 抬梁】抬高一腿到木梁上激烈插入，手抓头发', image_prompt: 'Vertical side medium low-angle shot, he lifts one leg high onto wooden beam and fucks her hard, hand in her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 弯齿】弯折在低齿轮上，激烈插入不停打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over lower gear, man pounding her while delivering continuous spanks' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】手按冷黄铜上，巨大钟表机械在背景', image_prompt: 'Vertical three-quarter front medium wide shot, her hands against cold brass and the giant clock mechanisms' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和黄铜齿轮，精液滴落金属齿', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and brass gear, cum on metal teeth' },
    ]
  },
  {
    id: 'imax_theater',
    title: 'Empty IMAX Theater',
    titleZh: '空IMAX影厅座椅',
    category: '猎奇特奇',
    description: '空IMAX影厅座椅中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty IMAX theater at night, giant blank screen, steep seating, single aisle light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿 oversized 帽衫和牛仔裤，男人穿黑色衬衫，按在大影厅座位上', image_prompt: 'Vertical full-body front wide establishing shot, woman in oversized hoodie and jeans, man in black shirt pushes her into large theater seat' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】拉回头发粗暴亲吻，巨大空白屏幕在背景', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man yanks her hair back and forces rough clothed kiss, huge blank screen behind them' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按座】双手按在座位扶手上，隔着牛仔裤打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists to seat arms and spanks her over jeans' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】牛仔裤拉下，巨大屏幕隐约可见', image_prompt: 'Vertical three-quarter rear low-angle wide shot, jeans yanked down, enormous screen looming' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】传教士在宽影厅座位上，激烈插入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man spreads her legs and fucks her hard in missionary on wide theater seat' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 翻转】翻身四肢着地在座位间，激烈后入拉头发', image_prompt: 'Vertical side medium low-angle shot, he flips her onto all fours across seats and takes her in doggy while pulling her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 仰望】仰望巨大屏幕，脸压座位，全身重量压入', image_prompt: 'Vertical over-the-shoulder wide shot, high-angle shot looking toward giant screen, woman face down, man full-weight prone bone' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】脸压在座椅布料上，空白白色屏幕在背景', image_prompt: 'Vertical three-quarter front medium wide shot, her face against seat fabric and the blank white screen' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和影厅座位，走廊灯下可见', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and theater seat, cum under single aisle light' },
    ]
  },
  {
    id: 'skeleton_hall',
    title: 'Natural History Skeleton Hall',
    titleZh: '标本馆骨架展厅',
    category: '猎奇特奇',
    description: '标本馆骨架展厅中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, natural history museum skeleton hall at night, giant dinosaur and animal skeletons, dim blue lights, polished floor, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿短款外套和打底裤，男人穿黑色夹克，按在恐龙骨架腿前', image_prompt: 'Vertical full-body front wide establishing shot, woman in short coat and tights, man in dark jacket pins her against towering dinosaur skeleton leg' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧捏下巴粗暴亲吻，巨大骨头环绕', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her jaw hard and forces rough clothed kiss, giant bones surrounding them' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按骨】转身按在骨头上，双手举高，隔着打底裤打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he turns her around, pins her wrists to bone and spanks her over tights' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撕裤】打底裤撕开，巨大骨架在头顶', image_prompt: 'Vertical three-quarter rear low-angle wide shot, tights ripped open, massive skeleton looming above' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在骨骼结构上，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against bone structure, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 举起】抬起双腿，悬空站姿插入在骨架前，手轻掐喉咙', image_prompt: 'Vertical side medium low-angle shot, he lifts both her legs and fucks her against skeleton, hand lightly choking' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 地板】四肢着地在抛光地板上，激烈后入拉头发', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours on polished floor, man behind her in doggy while pulling her hair' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她的脸和巨大胸腔在背景', image_prompt: 'Vertical three-quarter front medium wide shot, her face and the giant ribcage in the background' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和抛光地板，精液滴落化石铭牌旁', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and polished floor, cum next to a fossil plaque' },
    ]
  },
  // ═══════════════════════════════════════════════════════════════════════════
  // 分类：凌辱羞耻场景（10个）
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'mall_parking_camera',
    title: 'Mall Parking Camera Dead Angle',
    titleZh: '商场地下停车场监控死角',
    category: '凌辱羞耻',
    description: '商场地下停车场监控死角中的激情剧情，强调暴露和被看',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, dim underground mall parking at night, concrete pillars, security camera in distance, cold fluorescent light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿短款外套和紧身裙，男人穿黑色夹克，按在面向远处监控的柱子上', image_prompt: 'Vertical full-body front wide establishing shot, woman in short coat and tight skirt, man in black jacket forces her against pillar facing distant camera' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】拉回头发让她必须看向监控，粗暴亲吻', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man yanks her hair back hard so she has to look toward camera, rough clothed kiss' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按柱】双手举高按在柱子上，面向监控方向打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins both her wrists high and spanks her over skirt while she is forced to face camera direction' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩裙】裙子掀到腰间，内裤拨到一边，脸仍转向监控', image_prompt: 'Vertical three-quarter rear low-angle wide shot, skirt flipped up, underwear pushed aside, her face still turned toward camera' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入，强迫她继续看监控，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind while forcing her to keep looking at camera, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 抬腿】抬高一腿激烈插入，手抓头发让她面向监控', image_prompt: 'Vertical side medium low-angle shot, he lifts one leg high and fucks her hard, hand in her hair making her face the camera' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 四肢】四肢着地在水泥上，激烈后入不停打屁股，监控在背景', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours on concrete, man behind her in doggy while continuously spanking, camera visible in background' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她羞红的脸和远处监控镜头', image_prompt: 'Vertical three-quarter front medium wide shot, her flushed ashamed face and the distant camera lens' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到她脸上和口中，精液滴落仍被迫面向监控', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her face and open mouth, cum dripping while she is still forced to face camera direction' },
    ]
  },
  {
    id: 'office_glass_window',
    title: 'High-rise Office Glass Window',
    titleZh: '写字楼落地窗办公室',
    category: '凌辱羞耻',
    description: '写字楼落地窗办公室中的激情剧情，强调暴露和被看',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty high-rise office at night, full floor-to-ceiling glass, city lights outside, desk and office chair, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿衬衫和铅笔裙，男人穿衬衫，按在面向城市的玻璃上', image_prompt: 'Vertical full-body front wide establishing shot, woman in blouse and pencil skirt, man in dress shirt pushes her against glass facing city' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】抓头发让她看其他大楼窗户，粗暴亲吻', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair and forces her to look at windows of other buildings, rough clothed kiss' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按玻】双手按在玻璃上，隔着裙子打屁股，面向城市', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists to glass and spanks her over skirt while she faces city' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩裙】裙子撩到腰间，内裤拨到一边，城市灯光映在玻璃上', image_prompt: 'Vertical three-quarter rear low-angle wide shot, skirt hiked up, underwear pulled aside, city lights reflecting on glass' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在玻璃上，强迫她继续向外看，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against glass, forcing her to keep looking outward, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 举起】抬起双腿，悬空站姿插入在窗前，手轻掐喉咙', image_prompt: 'Vertical side medium low-angle shot, he lifts both her legs and fucks her against window, hand around her throat lightly' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 桌前】弯折在办公桌上面向玻璃，激烈插入打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over office desk facing glass, man pounding her while spanking' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她羞愧的表情映在玻璃上和城市灯光', image_prompt: 'Vertical three-quarter front medium wide shot, her ashamed expression reflected in glass and the city lights outside' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和玻璃上，精液沿窗流下', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and glass, cum sliding down window' },
    ]
  },
  {
    id: 'convenience_store_alley',
    title: 'Convenience Store Back Alley',
    titleZh: '便利店后门巷弄',
    category: '凌辱羞耻',
    description: '便利店后门巷弄中的激情剧情，强调暴露和被看',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, narrow alley behind convenience store at night, trash bins, fluorescent sign light, wet ground, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿短款夹克和牛仔裤，男人穿帽衫，按在垃圾桶旁的肮脏墙上', image_prompt: 'Vertical full-body front wide establishing shot, woman in short jacket and jeans, man in hoodie forces her against dirty wall next to trash bins' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】拉回头发让她面向店后门，粗暴亲吻', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man yanks her hair and forces her face toward store back door, rough clothed kiss' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按墙】双手举高按在墙上，隔着牛仔裤打屁股，面向门', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists high and spanks her hard over jeans while she faces door' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】牛仔裤拉下，保持面向可能有人出来的方向', image_prompt: 'Vertical three-quarter rear low-angle wide shot, jeans pulled down, she is kept facing the possibility of someone coming out' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入，强迫她看门，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind while forcing her to look at door, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 跪地】跪在垃圾桶间，粗暴跪姿后入，手抓头发', image_prompt: 'Vertical side medium low-angle shot, he drops her to her knees among trash bins and takes her in rough kneeling doggy, hand in her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 压地】脸压在垃圾桶旁，全身重量压入，手按脖子', image_prompt: 'Vertical over-the-shoulder wide shot, woman face down near bins, man full-weight prone bone with hand pressing her neck' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她羞愧的脸和肮脏巷弄地面', image_prompt: 'Vertical three-quarter front medium wide shot, her ashamed face and the dirty alley ground' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到她脸上和口中，精液滴落湿地砖旁垃圾桶', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her face and open mouth, cum dripping onto wet ground near bins' },
    ]
  },
  {
    id: 'gym_shower_door',
    title: 'Gym Shower Corridor',
    titleZh: '健身房淋浴间门口',
    category: '凌辱羞耻',
    description: '健身房淋浴间门口中的激情剧情，强调暴露和被看',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty gym shower corridor at night, tiled walls, half-open shower curtains, fluorescent light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿运动背心和短裤，男人穿背心，按在淋浴间外瓷砖墙上', image_prompt: 'Vertical full-body front wide establishing shot, woman in sports bra and shorts, man in tank top pins her against tiled wall just outside showers' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】抓头发让她看打开的淋浴区，粗暴亲吻', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair and forces her to look into open shower area, rough clothed kiss' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按墙】双手举高按在墙上，隔着短裤打屁股，面向淋浴间', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists high and spanks her over shorts while she faces showers' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】短裤拉下，空淋浴间在背景可见', image_prompt: 'Vertical three-quarter rear low-angle wide shot, shorts pulled down, empty shower stalls visible behind' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入，强迫她继续看淋浴间，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind while forcing her to keep looking into showers, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 抬腿】抬高一腿激烈插入抵在瓷砖上，手掐喉咙', image_prompt: 'Vertical side medium low-angle shot, he lifts one leg high and fucks her hard against tiles, hand around her throat' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 湿地】四肢着地在湿地砖上，激烈后入打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours on wet tiled floor, man behind her in doggy while spanking' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她羞红的脸和打开的淋浴帘', image_prompt: 'Vertical three-quarter front medium wide shot, her flushed face and the open shower curtains' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和湿地砖，精液混合水流', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and wet tiles, cum mixing with water' },
    ]
  },
  {
    id: 'library_study_window',
    title: 'Library Study Room Window',
    titleZh: '图书馆自习室落地窗',
    category: '凌辱羞耻',
    description: '图书馆自习室落地窗中的激情剧情，强调暴露和被看',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty library study room at night, large windows facing corridor, desks and chairs, dim desk lamp, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿开衫和裙子，男人穿毛衣，按在面向黑暗走廊的玻璃上', image_prompt: 'Vertical full-body front wide establishing shot, woman in cardigan and skirt, man in sweater forces her against glass facing dark corridor' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】拉回头发让她看走廊，粗暴亲吻', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man yanks her hair so she has to look into corridor, rough clothed kiss' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按玻】双手按在玻璃上，隔着裙子打屁股，面向走廊', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists to glass and spanks her over skirt while she faces corridor' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩裙】裙子撩到腰间，内裤拨到一边，走廊在玻璃中可见', image_prompt: 'Vertical three-quarter rear low-angle wide shot, skirt hiked up, underwear pushed aside, corridor visible through glass' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在玻璃上，强迫她继续看走廊', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against glass, forcing her to keep watching corridor' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 举起】抬起双腿，悬空站姿插入在窗前，手抓头发', image_prompt: 'Vertical side medium low-angle shot, he lifts both legs and fucks her against window, hand in her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 桌前】弯折在自习桌上面向玻璃，激烈插入打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over study desk facing glass, man pounding her while spanking' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她羞愧的映在玻璃上和空走廊', image_prompt: 'Vertical three-quarter front medium wide shot, her ashamed reflection in glass and the empty corridor beyond' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和玻璃上，精液沿窗流下', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and glass, cum sliding down window' },
    ]
  },
  {
    id: 'hotel_corridor_end',
    title: 'Hotel Corridor End',
    titleZh: '酒店走廊尽头',
    category: '凌辱羞耻',
    description: '酒店走廊尽头中的激情剧情，强调暴露和被看',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty hotel corridor at night, long carpet, doors on both sides, single wall light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿短款连衣裙和外套，男人穿黑色夹克，按在走廊尽头墙上', image_prompt: 'Vertical full-body front wide establishing shot, woman in short dress and coat, man in dark jacket pins her against wall at end of corridor' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】抓头发让她看长空走廊，粗暴亲吻', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair and forces her to look down long empty corridor, rough clothed kiss' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按墙】双手举高按在墙上，隔着裙子打屁股，面向走廊', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists high and spanks her over dress while she faces corridor' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩裙】裙子掀到腰间，保持面向可能走来的客人', image_prompt: 'Vertical three-quarter rear low-angle wide shot, dress flipped up, she is kept looking toward possible approaching guests' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入，强迫她看走廊，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind while forcing her to watch corridor, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 抬腿】抬高一腿激烈插入抵在墙上，手掐喉咙', image_prompt: 'Vertical side medium low-angle shot, he lifts one leg high and fucks her hard against wall, hand around her throat' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 四肢】四肢着地在走廊地毯上，激烈后入拉头发', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours on carpet, man behind her in doggy while pulling her hair' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她羞愧的脸和延伸在后的长空走廊', image_prompt: 'Vertical three-quarter front medium wide shot, her ashamed face and the long empty corridor stretching behind' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到她脸上和口中，精液滴落酒店地毯', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her face and open mouth, cum dripping onto hotel carpet' },
    ]
  },
  {
    id: 'movie_theater_back',
    title: 'Movie Theater Back Row',
    titleZh: '电影院后排座位',
    category: '凌辱羞耻',
    description: '电影院后排座位中的激情剧情，强调暴露和被看',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, nearly empty movie theater at night, large screen playing, back row seats, dim light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿帽衫和牛仔裤，男人穿黑色衬衫，按在后排座位上', image_prompt: 'Vertical full-body front wide establishing shot, woman in hoodie and jeans, man in black shirt forces her into back row seat' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】拉回头发让她面向屏幕和其他座位，粗暴亲吻', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man yanks her hair so she has to face screen and possible other seats, rough clothed kiss' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按座】双手按在座位扶手上，隔着牛仔裤打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists to seat arms and spanks her over jeans' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】牛仔裤拉下，发光屏幕和空座位可见', image_prompt: 'Vertical three-quarter rear low-angle wide shot, jeans pulled down, glowing screen and empty seats visible' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】传教士在影院座位上，激烈插入面向屏幕', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man spreads her legs and fucks her hard in missionary on theater seat while she faces screen' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 翻转】翻身四肢着地在座位间，激烈后入拉头发', image_prompt: 'Vertical side medium low-angle shot, he flips her onto all fours across seats and takes her in doggy while pulling her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 仰望】仰望巨大屏幕，脸压座位，全身重量压入', image_prompt: 'Vertical over-the-shoulder wide shot, high-angle shot looking toward screen, woman face down, man full-weight prone bone' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她羞红的脸和巨大发光屏幕', image_prompt: 'Vertical three-quarter front medium wide shot, her flushed face and the large glowing screen' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和影厅座位，屏幕灯下可见', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and theater seat, cum under screen light' },
    ]
  },
  {
    id: 'gym_locker_front',
    title: 'Gym Locker Front',
    titleZh: '健身房更衣柜前',
    category: '凌辱羞耻',
    description: '健身房更衣柜前中的激情剧情，强调暴露和被看',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty gym locker room at night, rows of open lockers, wooden benches, fluorescent lights, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿运动背心和短裤，男人穿背心，按在一排打开的储物柜前', image_prompt: 'Vertical full-body front wide establishing shot, woman in sports bra and shorts, man in tank top pins her against row of open lockers' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】抓头发让她看打开的储物柜，粗暴亲吻', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair and forces her to look into open lockers, rough clothed kiss' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按柜】双手举高按在储物柜上，隔着短裤打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists high on lockers and spanks her over shorts' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】短裤拉下，打开的柜门环绕', image_prompt: 'Vertical three-quarter rear low-angle wide shot, shorts pulled down, open locker doors surrounding them' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在储物柜上，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against lockers, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 凳上】落地木凳上传教士，腿抬高，手抓头发', image_prompt: 'Vertical side medium low-angle shot, he drops her onto bench and takes her in missionary with legs high, hand in her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 四肢】四肢着地在凳上，激烈后入打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours on bench, man pounding her in doggy while spanking' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她羞愧的脸和打开的柜内', image_prompt: 'Vertical three-quarter front medium wide shot, her ashamed face and the open locker interiors' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和木凳，精液滴落打开的柜内', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and wooden bench, cum dripping into an open locker' },
    ]
  },
  {
    id: 'overpass_glass',
    title: 'Pedestrian Overpass Glass',
    titleZh: '天桥玻璃围栏边',
    category: '凌辱羞耻',
    description: '天桥玻璃围栏边中的激情剧情，强调暴露和被看',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, pedestrian overpass at night, glass railing, cars passing below, street lights, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿短款外套和裙子，男人穿黑色夹克，按在面向下方马路的玻璃围栏上', image_prompt: 'Vertical full-body front wide establishing shot, woman in short coat and skirt, man in dark jacket forces her against glass railing facing road below' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】拉回头发让她看下方车辆，粗暴亲吻', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man yanks her hair so she has to look down at passing cars, rough clothed kiss' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按栏】双手按在玻璃围栏上，隔着裙子打屁股，面向车流', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists to glass and spanks her over skirt while she faces traffic' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩裙】裙子掀到腰间，下方车辆在玻璃中可见', image_prompt: 'Vertical three-quarter rear low-angle wide shot, skirt flipped up, cars moving below visible through glass' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在围栏上，强迫她继续向下看', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against railing, forcing her to keep looking down' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 抬栏】抬高一腿到围栏上激烈插入，手掐喉咙', image_prompt: 'Vertical side medium low-angle shot, he lifts one leg high onto railing and fucks her hard, hand around her throat' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 俯望】俯望马路，弯折在围栏上，激烈插入打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, high-angle shot looking down at road, woman bent over railing, man pounding her while spanking' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她羞愧的脸和下方车流', image_prompt: 'Vertical three-quarter front medium wide shot, her ashamed face and the cars streaming below' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到她脸上和口中，精液滴落车流继续在下', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her face and open mouth, cum dripping while traffic continues below' },
    ]
  },
  {
    id: 'office_pantry_window',
    title: 'Office Pantry Window',
    titleZh: '公司茶水间落地窗',
    category: '凌辱羞耻',
    description: '公司茶水间落地窗中的激情剧情，强调暴露和被看',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty office pantry at night, large window facing corridor, coffee machine, dim light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿衬衫和裙子，男人穿衬衫，按在面向黑暗办公室走廊的窗上', image_prompt: 'Vertical full-body front wide establishing shot, woman in blouse and skirt, man in dress shirt pins her against window facing dark office corridor' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】抓头发让她看走廊，粗暴亲吻', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair and forces her to look into corridor, rough clothed kiss' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按窗】双手按在玻璃上，隔着裙子打屁股，面向走廊', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists to glass and spanks her over skirt while she faces corridor' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩裙】裙子撩到腰间，内裤拨到一边，走廊可见', image_prompt: 'Vertical three-quarter rear low-angle wide shot, skirt hiked up, underwear pushed aside, corridor visible' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在窗上，强迫她继续看走廊', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against window, forcing her to keep watching corridor' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 举起】抬起双腿，悬空站姿插入在玻璃前，手抓头发', image_prompt: 'Vertical side medium low-angle shot, he lifts both legs and fucks her against glass, hand in her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 台前】弯折在吧台上面向窗，激烈插入打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over counter facing window, man pounding her while spanking' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她羞愧的映在玻璃上和空走廊', image_prompt: 'Vertical three-quarter front medium wide shot, her ashamed reflection and the empty corridor beyond' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和玻璃上，精液沿窗流下', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and glass, cum sliding down window' },
    ]
  },
  // ═══════════════════════════════════════════════════════════════════════════
  // 分类：恐怖惊奇场景（10个）
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'psychiatric_hospital',
    title: 'Abandoned Psychiatric Hospital',
    titleZh: '废弃精神病院走廊',
    category: '恐怖惊奇',
    description: '废弃精神病院走廊中的激情剧情，阴森诡异',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, abandoned psychiatric hospital corridor at night, peeling walls, broken lights flickering, long shadows, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿薄款外套和裙子，男人穿黑色夹克，推到闪烁灯光下的破裂墙前', image_prompt: 'Vertical full-body front wide establishing shot, woman in thin coat and skirt, man in dark jacket pushes her against cracked wall under flickering light' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】拉回头发粗暴亲吻，灯光突然暗了一秒', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man yanks her hair hard and forces rough clothed kiss as light suddenly goes dark for a second' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按墙】双手举高按在墙上，隔着裙子打屁股，阴影不正常拉伸', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists high and spanks her over skirt while shadows stretch unnaturally' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩裙】裙子掀到腰间，破轮椅在黑暗背景中可见', image_prompt: 'Vertical three-quarter rear low-angle wide shot, skirt flipped up, broken wheelchair visible in dark background' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在墙上，站姿后入在不稳定灯光下', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against wall, standing rear entry under unstable light' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 抬腿】抬高一腿激烈插入，拉头发，灯光剧烈闪烁', image_prompt: 'Vertical side medium low-angle shot, he lifts one leg high and fucks her hard, hand in her hair, light flickering violently' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 四肢】四肢着地在肮脏地板上，激烈后入打屁股，长走廊消失在黑暗中', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours on dirty floor, man behind her in doggy while spanking, long corridor disappearing into darkness' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她的脸和走廊远端突然出现的阴影人形', image_prompt: 'Vertical three-quarter front medium wide shot, her face and the sudden appearance of a shadowy figure shape in far end of corridor' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到她脸上和口中，精液滴落灯光终于熄灭', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her face and open mouth, cum dripping as light finally dies' },
    ]
  },
  {
    id: 'underground_crypt',
    title: 'Underground Crypt',
    titleZh: '地下墓穴石棺旁',
    category: '恐怖惊奇',
    description: '地下墓穴石棺旁中的激情剧情，阴森诡异',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, underground crypt at night, stone sarcophagi, dripping water, single candle light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿长款黑色大衣和靴子，男人穿黑色衬衫，推到冰冷石棺前', image_prompt: 'Vertical full-body front wide establishing shot, woman in long dark coat and boots, man in black shirt forces her against cold stone sarcophagus' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】抓头发粗暴亲吻，蜡烛火焰剧烈摇晃', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair and forces deep clothed kiss, candle flame flickering wildly' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按棺】双手按在石棺盖上，隔着大衣打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists to stone lid and spanks her over coat' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 打开】大衣打开，裤子拉下，古代雕刻在石上可见', image_prompt: 'Vertical three-quarter rear low-angle wide shot, coat opened, pants pulled down, ancient carvings visible on stone' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在石棺上，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against sarcophagus, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 举起】抬起双腿，悬空站姿插入在石棺边缘，手轻掐喉咙', image_prompt: 'Vertical side medium low-angle shot, he lifts both legs and fucks her on edge of stone, hand around her throat lightly' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 弯棺】弯折在石棺上，激烈插入不停打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over sarcophagus, man pounding her while delivering continuous spanks' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她的脸和黑暗角落蜡烛后突然移动的物体', image_prompt: 'Vertical three-quarter front medium wide shot, her face and a sudden movement of something in dark corner behind candle' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和冰冷石头上，精液在古老表面对比鲜明', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and cold stone, cum contrasting with ancient surface' },
    ]
  },
  {
    id: 'haunted_theater',
    title: 'Haunted Theater Backstage',
    titleZh: '闹鬼剧院后台',
    category: '恐怖惊奇',
    description: '闹鬼剧院后台中的激情剧情，阴森诡异',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, abandoned theater backstage at night, dusty curtains, old props, single bare bulb swinging, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿短款夹克和裙子，男人穿黑色衬衫，按在灰尘窗帘前', image_prompt: 'Vertical full-body front wide establishing shot, woman in short jacket and skirt, man in dark shirt pins her against dusty curtain' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】拉回头发粗暴亲吻，灯泡摇晃阴影跳动', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man yanks her hair and forces rough clothed kiss as bulb swings and shadows jump' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按墙】双手举高按在墙上，隔着裙子打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists high on wall and spanks her over skirt' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩裙】裙子掀到腰间，旧人体模型在黑暗背景中站立', image_prompt: 'Vertical three-quarter rear low-angle wide shot, skirt flipped up, old mannequins standing in dark background' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在窗帘上，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against curtain, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 抬腿】抬高一腿激烈插入，拉头发，灯泡剧烈摇晃', image_prompt: 'Vertical side medium low-angle shot, he lifts one leg high and fucks her hard, hand in her hair, bulb swinging violently' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 道具】四肢着地在道具间，激烈后入打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours among props, man behind her in doggy while spanking' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她的脸和人体模型空洞的眼睛突然反射光线', image_prompt: 'Vertical three-quarter front medium wide shot, her face and a mannequin blank eyes suddenly catching the light' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到她脸上和口中，精液滴落摇晃灯泡下', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her face and open mouth, cum dripping under swinging bulb' },
    ]
  },
  {
    id: 'hospital_green_light',
    title: 'Abandoned Hospital Operating Light',
    titleZh: '废弃医院手术灯下',
    category: '恐怖惊奇',
    description: '废弃医院手术灯下中的激情剧情，阴森诡异',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, abandoned operating room at night, old surgical table, broken operating light flickering green, green tiles, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿薄款外套和裤子，男人穿黑色夹克，推到旧手术台上', image_prompt: 'Vertical full-body front wide establishing shot, woman in thin coat and pants, man in dark jacket pushes her onto old surgical table' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧捏下巴粗暴亲吻，在闪烁的绿光下', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her jaw hard and forces rough clothed kiss under flickering green light' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按台】双手按在手术台边缘，隔着裤子打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins both her wrists to table and spanks her over pants' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】裤子拉下，破碎灯投下病态绿阴影', image_prompt: 'Vertical three-quarter rear low-angle wide shot, pants yanked down, broken light casting sickly green shadows' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】传教士在手术台上，激烈插入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man spreads her legs and fucks her hard in missionary on surgical table' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 翻转】翻身四肢着地在台上，激烈后入拉头发', image_prompt: 'Vertical side medium low-angle shot, he flips her onto all fours on table and takes her in aggressive doggy while pulling her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 灯影】从破碎灯下俯望，脸压台面，全身重量压入', image_prompt: 'Vertical over-the-shoulder wide shot, high-angle shot from broken light, woman face down, man full-weight prone bone' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她的脸和黑暗玻璃柜中突然反射的移动物体', image_prompt: 'Vertical three-quarter front medium wide shot, her face and a sudden reflection of something moving in dark glass cabinet' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和金属台面，绿闪烁灯下可见', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and metal table, cum under green flickering light' },
    ]
  },
  {
    id: 'church_basement_fog',
    title: 'Foggy Church Basement',
    titleZh: '雾中废弃教堂地下室',
    category: '恐怖惊奇',
    description: '雾中废弃教堂地下室中的激情剧情，阴森诡异',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, foggy abandoned church basement at night, stone walls, old pews, single candle, thick fog drifting in, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿长款大衣和靴子，男人穿黑色大衣，推到冰冷石柱前', image_prompt: 'Vertical full-body front wide establishing shot, woman in long coat and boots, man in black coat forces her against cold stone pillar' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】拉回头发粗暴亲吻，雾气更浓', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man yanks her hair and forces deep clothed kiss as fog swirls thicker' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按柱】双手举高按在柱子上，隔着大衣打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists high and spanks her over coat' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 打开】大衣打开，裤子拉下，雾气在腿间卷曲', image_prompt: 'Vertical three-quarter rear low-angle wide shot, coat opened, pants pulled down, fog curling around their legs' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在柱子上，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against pillar, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 举起】抬起双腿，悬空站姿插入，手轻掐喉咙', image_prompt: 'Vertical side medium low-angle shot, he lifts both legs and fucks her hard, hand around her throat lightly' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 弯凳】弯折在旧长凳上，激烈插入打屁股，雾气更浓', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over old pew, man pounding her while spanking, fog thickening' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她的脸和浓雾背后突然形成的形状', image_prompt: 'Vertical three-quarter front medium wide shot, her face and a sudden shape forming in dense fog behind them' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和石地板上，精液混合雾气水分', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and stone floor, cum mixing with fog moisture' },
    ]
  },
  {
    id: 'doll_factory',
    title: 'Abandoned Doll Factory',
    titleZh: '玩偶工厂堆满人偶的房间',
    category: '恐怖惊奇',
    description: '玩偶工厂堆满人偶的房间中的激情剧情，阴森诡异',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, abandoned doll factory room at night, shelves full of old porcelain dolls with cracked faces, single hanging bulb, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿短款夹克和裙子，男人穿黑色衬衫，按在盯着人偶的架子上', image_prompt: 'Vertical full-body front wide establishing shot, woman in short jacket and skirt, man in dark shirt pins her against shelf of staring dolls' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧抓头发粗暴亲吻，数十只人偶眼睛反射光线', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair hard and forces rough clothed kiss, dozens of doll eyes reflecting light' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按架】双手举高按在架子上，隔着裙子打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists high and spanks her over skirt' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩裙】裙子掀到腰间，一排排破裂人偶脸在观看', image_prompt: 'Vertical three-quarter rear low-angle wide shot, skirt flipped up, rows of cracked doll faces watching' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在架子上，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against shelf, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 抬腿】抬高一腿激烈插入，拉头发', image_prompt: 'Vertical side medium low-angle shot, he lifts one leg high and fucks her hard, hand in her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 地板】四肢着地在灰尘地板上，激烈后入打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours on dusty floor, man behind her in doggy while spanking' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她的脸和一只人偶的眼睛似乎移动了', image_prompt: 'Vertical three-quarter front medium wide shot, her face and a doll eye that seems to have moved' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到她脸上和口中，精液滴落在人偶间', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her face and open mouth, cum dripping among the dolls' },
    ]
  },
  {
    id: 'sunken_ship',
    title: 'Half-flooded Ship Cabin',
    titleZh: '沉船舱室进水边缘',
    category: '恐怖惊奇',
    description: '沉船舱室进水边缘中的激情剧情，阴森诡异',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, half-flooded abandoned ship cabin at night, water lapping at floor, rusted walls, single emergency light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿湿外套和裤子，男人穿黑色夹克，推到水位线上锈墙前', image_prompt: 'Vertical full-body front wide establishing shot, woman in wet coat and pants, man in dark jacket forces her against rusted wall above water line' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】拉回头发粗暴亲吻，水声更大', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man yanks her hair and forces rough clothed kiss as water sloshes louder' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按墙】双手举高按在墙上，隔着湿裤子打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists high and spanks her over wet pants' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】裤子拉下，黑暗水面反射应急灯光', image_prompt: 'Vertical three-quarter rear low-angle wide shot, pants pulled down, dark water reflecting emergency light' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在墙上，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against wall, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 抬腿】抬高一腿激烈插入，手掐喉咙', image_prompt: 'Vertical side medium low-angle shot, he lifts one leg high and fucks her hard, hand around her throat' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 弯桌】弯折在锈蚀桌上，激烈插入打屁股，水位微升', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over rusted table, man pounding her while spanking, water rising slightly' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她的脸和黑暗水面上突然的泼溅', image_prompt: 'Vertical three-quarter front medium wide shot, her face and a sudden splash in dark water behind them' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和锈蚀金属上，精液混合水滴', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and rusted metal, cum mixing with water droplets' },
    ]
  },
  {
    id: 'castle_wine_cellar',
    title: 'Castle Wine Cellar',
    titleZh: '古堡地下酒窖',
    category: '恐怖惊奇',
    description: '古堡地下酒窖中的激情剧情，阴森诡异',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, ancient castle wine cellar at night, stone arches, old barrels, single torch light, deep shadows, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿长款披风式大衣和靴子，男人穿黑色衬衫，按在石拱前', image_prompt: 'Vertical full-body front wide establishing shot, woman in long cloak-like coat and boots, man in dark shirt pins her against stone arch' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧抓头发粗暴亲吻，火把闪烁', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair hard and forces deep clothed kiss as torch flickers' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按石】双手按在冷石上，隔着大衣打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists to cold stone and spanks her over coat' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 打开】大衣打开，裤子拉下，一排排黑暗酒桶在背景', image_prompt: 'Vertical three-quarter rear low-angle wide shot, coat opened, pants pulled down, rows of dark barrels in background' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在拱门上，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against arch, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 举起】抬起双腿，悬空站姿插入，手抓头发', image_prompt: 'Vertical side medium low-angle shot, he lifts both legs and fucks her hard, hand in her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 弯桶】弯折在大酒桶上，激烈插入不停打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over large barrel, man pounding her while delivering continuous spanks' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她的脸和酒桶间突然移动的物体', image_prompt: 'Vertical three-quarter front medium wide shot, her face and a sudden sound of something shifting among barrels' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和石地板，火把灯下可见', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and stone floor, cum under torch light' },
    ]
  },
  {
    id: 'mine_shaft',
    title: 'Abandoned Mine Shaft Platform',
    titleZh: '废弃矿坑升降井平台',
    category: '恐怖惊奇',
    description: '废弃矿坑升降井平台中的激情剧情，阴森诡异',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, abandoned mine shaft platform at night, deep black hole below, rusty metal, single lantern, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿厚夹克和牛仔裤，男人穿黑色大衣，推到锈蚀栏杆上面对竖井', image_prompt: 'Vertical full-body front wide establishing shot, woman in heavy jacket and jeans, man in dark coat forces her against rusty railing above shaft' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 拉发】拉回头发让她看黑暗深渊，粗暴亲吻', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man yanks her hair so she has to look down into black void, rough clothed kiss' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按栏】双手按在栏杆上，隔着牛仔裤打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists to railing and spanks her over jeans' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】牛仔裤拉下，下方无尽黑暗竖井', image_prompt: 'Vertical three-quarter rear low-angle wide shot, jeans pulled down, endless dark shaft below' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在栏杆上，站姿后入面对虚空', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against railing, standing rear entry while she faces void' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 抬栏】抬高一腿到栏杆上激烈插入，手掐喉咙', image_prompt: 'Vertical side medium low-angle shot, he lifts one leg high onto railing and fucks her hard, hand around her throat' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 俯井】俯望竖井，弯折在栏杆上，激烈插入打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, high-angle shot looking down shaft, woman bent over railing, man pounding her while spanking' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她的脸和下方突然传来的坠落回声', image_prompt: 'Vertical three-quarter front medium wide shot, her face and the sudden echo of something falling far below' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到她脸上和口中，精液滴落黑暗竖井', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her face and open mouth, cum dripping toward black shaft' },
    ]
  },
  {
    id: 'mirror_house_shatter',
    title: 'Mirror House Shatter',
    titleZh: '镜屋突然全部碎裂瞬间',
    category: '恐怖惊奇',
    description: '镜屋突然全部碎裂瞬间中的激情剧情，阴森诡异',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, abandoned mirror house at night, endless reflections, cracked mirrors already starting to fracture, dim colored lights, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 相遇】女人穿短款夹克和打底裤，男人穿黑色衬衫，按在大镜子上', image_prompt: 'Vertical full-body front wide establishing shot, woman in short jacket and tights, man in black shirt pins her against large mirror' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧抓头发粗暴亲吻，附近镜子突然裂开', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair hard and forces rough clothed kiss as crack suddenly spreads across nearby mirror' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按镜】双手举高按在镜子上，隔着打底裤打屁股，更多裂缝出现', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists high and spanks her over tights while more cracks appear' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撕裤】打底裤撕开，无数破裂反射可见', image_prompt: 'Vertical three-quarter rear low-angle wide shot, tights ripped open, multiple fractured reflections of them' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在镜子上，站姿后入镜子开始蛛网状裂开', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against mirror, standing rear entry as mirrors begin to spiderweb' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 举起】抬起双腿，悬空站姿插入，拉头发，玻璃开始掉落', image_prompt: 'Vertical side medium low-angle shot, he lifts both legs and fucks her hard, hand in her hair, glass starting to fall' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 碎地】四肢着地在碎玻璃地板上，激烈后入打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours on glass-strewn floor, man behind her in doggy while spanking' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她的脸和背景中大镜子完全碎裂', image_prompt: 'Vertical three-quarter front medium wide shot, her face and a large mirror shattering completely in background' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和碎玻璃上，精液混合闪烁碎片', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and broken glass, cum mixed with glittering shards' },
    ]
  },
  // ═══════════════════════════════════════════════════════════════════════════
  // 分类：角色扮演场景（10个）
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'doctor_patient',
    title: 'Doctor and Patient',
    titleZh: '医生与病人（诊室）',
    category: '角色扮演',
    description: '医生与病人诊室中的激情剧情，角色扮演，配SM医用手铐、白丝袜',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, the woman wearing sheer white nurse-inspired babydoll with built-in white lace bra, white thigh-high stockings with lace trim held up by white garter straps under her patient gown which gets progressively more disheveled, white patent leather high-heeled pumps, white satin collar with small silver bell, key SM-medical props: chrome speculum on instrument tray, white medical wrist restraint cuffs dangling from examination table rails, latex examination gloves, hypodermic syringe (empty) as prop, stethoscope around his neck, medical instruments on side tray, empty doctor office at night, examination table, white coat, medical equipment, dim lamp, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 问诊】女人穿半透明病人服露出内衬白色蕾丝护士装和白丝袜，男人穿白大褂，按在检查台上', image_prompt: 'Vertical full-body front wide establishing shot, woman in sheer patient gown with visible white lace nurse babydoll and white thigh-high stockings with lace trim under it, white patent leather heels, man in white doctor coat pushes her against examination table with medical wrist restraints visible' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 听诊】听诊器挂在脖子上，粗暴亲吻，病人服半开露出白色蕾丝', image_prompt: 'Vertical three-quarter rear high-angle wide shot, stethoscope around his neck, man forces rough clothed kiss, patient gown half open revealing white lace undergarment and white stockings, white satin collar with bell visible' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 医用手铐】双手被白色医用腕带铐在检查台栏杆上，隔着病人服打屁股', image_prompt: 'Vertical side profile low-angle medium shot, her wrists cuffed to examination table rails with white medical restraint straps, man spanks her over gown, white lace babydoll visible underneath, white stockings and heels' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩服】病人服撩到腰间，白丝袜和吊袜带清晰可见', image_prompt: 'Vertical three-quarter rear low-angle wide shot, gown flipped up to her waist, white thigh-high stockings with white garter straps and white lace panties clearly visible, speculum on instrument tray in background' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】传教士在检查台上，激烈插入，他戴乳胶手套', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man wearing latex examination gloves spreads her legs and fucks her hard in missionary on examination table, white stockings and heels visible, stethoscope swinging' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 翻转】翻身四肢着地在台上，激烈后入拉头发，乳胶手套抓白丝袜', image_prompt: 'Vertical side medium low-angle shot, he flips her onto all fours on table and takes her in aggressive doggy while pulling her hair, latex gloves gripping her white stocking-clad thigh, speculum visible on side tray' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 灯影】从检查灯下俯望，脸压台面，戴乳胶手套按后颈', image_prompt: 'Vertical over-the-shoulder wide shot, high-angle shot from examination light, woman face down with white stockings and heels raised, man full-weight prone bone wearing latex gloves pressing her neck' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她的脸和晃动的听诊器，白色缎面颈圈银铃', image_prompt: 'Vertical three-quarter front medium wide shot, her face and the stethoscope swinging in background, white satin collar with small silver bell visible on her neck, latex glove fingers gripping her chin' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和检查台面，白大褂灯下可见', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and examination table, cum under white coat light' },
    ]
  },
  {
    id: 'boss_secretary',
    title: 'Boss and Secretary',
    titleZh: '老板与女秘书（办公室）',
    category: '角色扮演',
    description: '老板与女秘书办公室中的激情剧情，配黑丝袜、吊袜带、领带捆绑SM道具',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, the woman wearing crisp white blouse, fitted black pencil skirt, sheer black thigh-high stockings with lace tops held up by black garter straps under her skirt, black satin suspender belt visible at waist, black stiletto high-heeled pumps, small pearl necklace, key SM props: silk necktie from his suit used as blindfold, leather wrist cuffs on desk, gold-edged paperweight as spanking tool, scattered office documents, empty corner office at night, large desk, leather chair, city lights through window, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 加班】女人穿白衬衫黑铅笔裙男人穿西装，按在大办公桌上黑丝袜隐约可见', image_prompt: 'Vertical full-body front wide establishing shot, woman in white blouse and fitted black pencil skirt, sheer black stockings with lace tops visible below hem, black stiletto heels, small pearl necklace, man in business suit pushes her against large office desk with scattered papers' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧捏下巴粗暴亲吻，用他的丝绸领带蒙住她眼睛', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her jaw hard and forces rough clothed kiss, his silk necktie wrapped around her eyes as blindfold, blouse still on, black stockings visible at edge' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按桌】双手被办公桌上的皮质手铐固定，隔着裙子打屁股', image_prompt: 'Vertical side profile low-angle medium shot, her wrists secured with leather office cuffs to desk, man spanks her over pencil skirt with gold-edged paperweight in other hand' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩裙】铅笔裙撩到腰间，黑色吊袜带和透明黑丝袜清晰', image_prompt: 'Vertical three-quarter rear low-angle wide shot, pencil skirt hiked up to waist revealing black satin suspender belt and sheer black stockings with lace tops, papers scattered, blindfold still on' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】传教士在办公桌上，激烈插入，他用领带牵引她脖子', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man spreads her legs and fucks her hard in missionary on office desk, silk tie used as leash around her neck, black stiletto heels visible, suspender belt and stockings clear' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 翻转】翻身四肢着地在桌上，激烈后入拉头发，皮手铐仍在', image_prompt: 'Vertical side medium low-angle shot, he flips her onto all fours on desk and takes her in aggressive doggy while pulling her hair, leather wrist cuffs still attached, suspender belt and black stockings framing her body' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 椅旁】弯折在皮椅旁，黑丝袜双腿分开，激烈插入打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over leather chair with sheer black stockings on spread legs, suspender belt at waist, man pounding her while spanking with hand' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她被蒙眼的脸上泛红，城市灯光映在背景', image_prompt: 'Vertical three-quarter front medium wide shot, her blindfolded flushed face, silk tie over eyes, pearl necklace on neck, and the city lights through office window in background' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和办公桌上，黑色吊袜带上沾有精液', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and desk, cum dripping onto suspender belt and stockings, blindfold still in place' },
    ]
  },
  {
    id: 'police_suspect',
    title: 'Police and Suspect',
    titleZh: '警察与嫌疑人（审讯室）',
    category: '角色扮演',
    description: '警察与嫌疑人审讯室中的激情剧情，配警用手铐、皮鞭、黑色连裤袜',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, the woman wearing an open-back orange prison jumpsuit unzipped to her waist to reveal black lace bra, black sheer pantyhose stocking legs visible through the open jumpsuit sides, black stiletto court heels, silver police handcuffs dangling from one wrist as submissive prop, key SM-police props: leather police belt with handcuffs and nightstick hanging from interrogation table edge, black leather riding crop resting on table, single overhead light swinging, empty police interrogation room at night, metal table, one-way mirror, single overhead light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 审讯】女人穿橙色囚服解开露出黑蕾丝和连裤袜，男人穿警服，按在金属桌上', image_prompt: 'Vertical full-body front wide establishing shot, woman in orange prison jumpsuit unzipped to waist revealing black lace bra underneath, black sheer pantyhose on her legs visible through open jumpsuit sides, black stiletto court heels, man in dark police uniform with badge pushes her against metal table, leather police belt and nightstick on table edge' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 手铐】双手被银色警用手铐锁在桌管上，粗暴亲吻', image_prompt: 'Vertical three-quarter rear high-angle wide shot, her wrists cuffed to metal table rail with silver police handcuffs, man grips her hair hard and forces rough clothed kiss, jumpsuit hanging open, black lace visible' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按桌】双手被铐固定在桌上，他用黑色皮鞭隔着囚服打屁股', image_prompt: 'Vertical side profile low-angle medium shot, her hands still cuffed to table rails, man uses black leather riding crop to spank her over open jumpsuit, black pantyhose-clad thighs visible' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩服】囚服完全褪到腰下，黑色连裤袜和黑色蕾丝内裤清晰', image_prompt: 'Vertical three-quarter rear low-angle wide shot, jumpsuit pushed down to her waist, black sheer pantyhose fully visible on legs and buttocks, black lace panties, riding crop resting on table' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】传教士在金属桌上，激烈插入，他握皮鞭', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man spreads her legs and fucks her hard in missionary on metal table, holds black leather riding crop in one hand, her wrists still cuffed, black pantyhose legs visible' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 翻转】翻身四肢着地在桌上，手铐拉到身后，激烈后入', image_prompt: 'Vertical side medium low-angle shot, he flips her onto all fours on table with cuffs pulling her hands behind her back, takes her in aggressive doggy while pulling her hair, black pantyhose framing her body' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 镜前】面向单向镜，弯折在桌上，黑色连裤袜双腿分开', image_prompt: 'Vertical over-the-shoulder wide shot, woman facing one-way mirror, bent over table with black pantyhose-clad legs spread, man pounding her while spanking with riding crop, her reflection visible in glass' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她被铐的脸和单向镜中自己的反射，警徽灯下', image_prompt: 'Vertical three-quarter front medium wide shot, her flushed face with handcuffs visible on her wrist, and her own reflection in one-way mirror, police badge catching overhead light' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和金属桌上，黑色连裤袜上沾精液', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and metal table, cum dripping onto black sheer pantyhose, handcuffs still on her wrists, riding crop on table' },
    ]
  },
  {
    id: 'maid_master',
    title: 'Maid and Master',
    titleZh: '女仆与主人（别墅客厅）',
    category: '角色扮演',
    description: '女仆与主人别墅客厅中的激情剧情，配白丝袜、蕾丝围裙、宠物项圈SM元素',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, the woman wearing classic black-and-white French maid outfit with short black satin dress, white lace apron with ruffled hem, white lace headband, white thigh-high stockings with satin trim held up by black garter straps under her dress, black patent leather Mary Jane heels, black leather pet collar with small silver bell and D-ring leash attachment around her neck, key SM-maid props: black feather duster resting on side table, plush velvet cushion on floor for kneeling, silver serving tray with spilled teacup, empty mansion living room at night, large sofa, chandelier, marble floor, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 侍候】女人穿法式女仆装戴宠物项圈，男人穿丝绸睡袍，按在大沙发上', image_prompt: 'Vertical full-body front wide establishing shot, woman in classic French maid outfit with short black satin dress and white lace apron with ruffled hem, white thigh-high stockings, black Mary Jane heels, black leather pet collar with silver bell and D-ring, man in silk robe pushes her against large sofa' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 项圈牵引】紧抓宠物项圈的D环粗暴亲吻，女仆装仍在', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips the D-ring of her pet collar pulling her close and forces rough clothed kiss, feather duster visible on side table, lace apron ruffles visible' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按沙发】双手按在沙发上，隔着女仆装打屁股，白丝袜清晰', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists to sofa and spanks her over maid dress, white thigh-high stockings with black garters clearly visible on her legs' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩裙】女仆装撩到腰间，黑色蕾丝内裤和白丝袜吊袜带清晰', image_prompt: 'Vertical three-quarter rear low-angle wide shot, short maid dress flipped up to waist, white stockings with black garter straps and black lace panties visible, feather duster in background' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】传教士在大沙发上，激烈插入，他牵宠物项圈牵引', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man spreads her legs and fucks her hard in missionary on large sofa, hand holding leash attached to her pet collar pulling it taut, white stockings visible' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 翻转】翻身四肢着地在沙发上，激烈后入拉头发，女仆装凌乱', image_prompt: 'Vertical side medium low-angle shot, he flips her onto all fours on sofa and takes her in aggressive doggy while pulling her hair by the maid headband, white stockings and garters framing her body' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 地毯】四肢着地在厚地毯上，激烈后入打屁股，项圈铃铛响', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours on thick carpet with white stockings, man behind her in doggy while spanking, the bell on her pet collar jingling with each impact' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她含着泪的脸和晃动的宠物项圈铃铛', image_prompt: 'Vertical three-quarter front medium wide shot, her flushed face with tears at the corners of eyes, the small silver bell on her pet collar swinging, chandelier in background' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和沙发上，宠物项圈上沾有精液', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and sofa, cum dripping down to her pet collar and white stockings, maid apron askew' },
    ]
  },
  {
    id: 'trainer_client',
    title: 'Fitness Trainer and Client',
    titleZh: '健身教练与学员（私教室）',
    category: '角色扮演',
    description: '健身教练与学员私教室中的激情剧情，配运动网袜、束腰带、阻力带SM元素',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, the woman wearing neon pink sports bra with cross-back straps and matching high-waisted compression leggings with mesh cutout panels, white athletic crew socks pulled up mid-calf, white chunky training sneakers, black sweat-wristbands on both wrists, hair tied in high ponytail with neon scrunchie, key SM-sports props: black resistance bands looped around mirror frame, foam roller on floor, latex gym gloves on his hands, empty private training room at night, yoga mats, mirrored walls, single overhead light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 训练】女人穿运动背心紧身裤白运动袜，男人穿训练衫，按在镜墙上', image_prompt: 'Vertical full-body front wide establishing shot, woman in neon pink sports bra and high-waisted compression leggings with mesh panels, white crew socks pulled up mid-calf, white chunky sneakers, black sweat-wristbands, man in training shirt pins her against mirror wall' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧抓头发粗暴亲吻，运动装仍在，阻力带在背景', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her ponytail hard and forces rough clothed kiss, sports bra and leggings still on, black resistance bands hanging from mirror frame in background' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按镜】双手按在镜子上，戴乳胶训练手套隔着紧身裤打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists to mirror and spanks her over compression leggings with latex gym gloves on, foam roller visible on floor' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 拉裤】紧身裤拉下，运动网袜和运动内裤清晰，镜中反射', image_prompt: 'Vertical three-quarter rear low-angle wide shot, compression leggings pulled down to mid-thigh, white athletic crew socks and black sport thong visible, mirror reflection shows her face' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在镜子上，站姿后入，阻力带绑手腕', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man wearing latex gloves enters her from behind against mirror, her wrists looped with black resistance band to mirror frame, standing rear entry, white sneakers visible' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 举起】抬起双腿悬空站姿插入在镜前，乳胶手套掐喉咙', image_prompt: 'Vertical side medium low-angle shot, he lifts both her legs and fucks her against mirror, latex gym gloves gripping her throat lightly, white sneakers pointed up, hair scrunchie loose' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 垫上】四肢着地在瑜伽垫上，激烈后入打屁股，乳胶手套', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours on yoga mat with white socks, man behind her in doggy while spanking with latex gym gloves, foam roller beside' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她汗湿的脸和镜中无限反射', image_prompt: 'Vertical three-quarter front medium wide shot, her sweat-glistening face and the infinite mirror reflections, neon scrunchie slipping from her ponytail' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和瑜伽垫上，阻力带松开', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and yoga mat, resistance band now slack at her wrist, latex gloves still on' },
    ]
  },
  {
    id: 'photographer_model',
    title: 'Photographer and Model',
    titleZh: '摄影师与模特（摄影棚）',
    category: '角色扮演',
    description: '摄影师与模特摄影棚中的激情剧情，配渔网袜、长手套、相机闪光灯SM元素',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear lights, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, the woman wearing sheer black chiffon floor-length gown with high slit revealing fishnet stockings with lace tops, black satin opera gloves reaching above her elbows, black satin choker with pearl pendant, black stiletto strappy heels, key SM-photo props: leather wrist cuffs as model restraints, vintage film camera with leather strap as prop, softbox light stand serving as bondage frame, tripod with leather ties, empty photography studio at night, backdrop paper, softbox lights, camera on tripod, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 拍摄】女人穿黑色薄纱长裙配渔网袜长手套，男人穿黑衬衫，按在背景纸前', image_prompt: 'Vertical full-body front wide establishing shot, woman in sheer black chiffon floor-length gown with high slit revealing fishnet stockings with lace tops underneath, black satin opera gloves, black satin choker with pearl pendant, black stiletto heels, man in black shirt pins her against backdrop paper' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 闪光】用相机闪光灯闪她眼睛，粗暴亲吻，长手套仍戴', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man holds vintage camera with leather strap flashing bright bulb into her face then forces rough clothed kiss, opera gloves still on her hands, gown slit open' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按纸】双手按在背景纸上，戴皮革手铐隔着薄纱打屁股', image_prompt: 'Vertical side profile low-angle medium shot, her wrists in leather cuffs pinned to backdrop paper, man spanks her over sheer gown, fishnet stockings and opera gloves clearly visible' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩裙】薄纱裙撩到腰间，渔网袜和蕾丝内裤清晰', image_prompt: 'Vertical three-quarter rear low-angle wide shot, sheer chiffon gown flipped up to waist, fishnet stockings with lace tops and black lace thong visible, opera gloves still on' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】传教士在背景纸前，激烈插入，他戴皮手套', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man wearing leather photographer gloves spreads her legs and fucks her hard in missionary on backdrop paper, opera gloves framing her body' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 翻转】翻身四肢着地在背景纸上，激烈后入，相机背带勒嘴', image_prompt: 'Vertical side medium low-angle shot, he flips her onto all fours on backdrop paper and takes her in aggressive doggy while pulling the vintage camera leather strap across her mouth as bit gag' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 灯下】在柔光箱灯下四肢着地，激烈后入打屁股，皮手铐仍在', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours under softbox light with fishnet stockings, man behind her in doggy while spanking, leather wrist cuffs still attached to backdrop, opera gloves visible' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她被闪光灯照亮的脸和三脚架上的相机红灯闪烁', image_prompt: 'Vertical three-quarter front medium wide shot, her face lit by camera flash, vintage camera red light blinking on tripod, opera glove fingers gripping her chin' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和背景纸上，渔网袜上沾精液', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and backdrop paper, cum dripping onto fishnet stockings, leather cuffs still on' },
    ]
  },
  {
    id: 'landlord_tenant',
    title: 'Landlord and Tenant',
    titleZh: '房东与女房客（公寓门口）',
    category: '角色扮演',
    description: '房东与女房客公寓门口中的激情剧情，配钥匙腰链、吊带袜、门链SM元素',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, the woman wearing cropped tan trench coat over a tight red satin mini dress, sheer nude thigh-high stockings with lace tops held up by thin gold chain suspender belt visible under the dress, black patent leather stiletto pumps with ankle straps, gold key-shaped pendant necklace, key ring on her finger, key SM-tenant props: brass key hanging from his hand as symbolic prop, leather wrist cuffs dangling from door handle, door chain lock serving as restraint point, empty apartment doorway at night, keys in hand, dim hallway light, door half-open, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 收租】女人穿米色外套配红裙金链吊带袜，男人穿衬衫，按在门框上', image_prompt: 'Vertical full-body front wide establishing shot, woman in cropped tan trench coat over tight red satin mini dress, sheer nude stockings with lace tops visible below hem, gold chain suspender belt at waist, black patent ankle-strap stiletto pumps, gold key pendant necklace, man in dress shirt pins her against door frame' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧抓头发粗暴亲吻，用钥匙抵她下巴抬起', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair hard with one hand and holds brass key under her chin with the other, forcing rough clothed kiss, trench coat half open' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按门】双手按在门框上戴皮革手铐，隔着红裙打屁股', image_prompt: 'Vertical side profile low-angle medium shot, her wrists in leather cuffs attached to door handle, man spanks her over red satin dress, suspender belt and nude stockings visible' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩裙】红裙撩到腰间，金色吊袜带和蕾丝内裤清晰', image_prompt: 'Vertical three-quarter rear low-angle wide shot, red mini dress flipped up to waist, gold chain suspender belt and sheer nude stockings with lace tops and black lace thong visible' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在门框上，站姿后入门链当牵引', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against door frame, using the door chain as makeshift leash pulling her head back, standing rear entry, stiletto heels lifted' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 举起】抬起双腿悬空站姿插入在门口，他掐她喉咙', image_prompt: 'Vertical side medium low-angle shot, he lifts both her legs and fucks her against door, hand around her throat, nude stockings and stiletto heels pointed up, suspender belt visible' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 走廊】四肢着地在走廊地毯上，激烈后入打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours on corridor carpet with nude stockings, man behind her in doggy while spanking, door chain visible behind' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她含泪的脸和金色钥匙项链在锁骨', image_prompt: 'Vertical three-quarter front medium wide shot, her flushed teary face, gold key pendant necklace resting on her collarbone, dim hallway light reflecting' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和地毯上，吊袜带上沾精液', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and corridor carpet, cum dripping down onto suspender belt and nude stockings' },
    ]
  },
  {
    id: 'mechanic_client',
    title: 'Mechanic and Client',
    titleZh: '修理工与女客户（车库）',
    category: '角色扮演',
    description: '修理工与女客户车库中的激情剧情，配油渍连裤袜、工装靴、麻绳SM元素',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, the woman wearing short black leather jacket over a tight red bodysuit, oil-stained sheer black thigh-high stockings with reinforced toes, black stiletto work boots with steel toe caps, silver chain belt at waist, key SM-mechanic props: heavy-duty leather work gloves on his hands, oil-stained shop rag tied around her neck as improvised collar, bungee cord hanging from car lift as bondage rope, wrenches and screwdrivers on wall as prop implements, empty auto repair garage at night, hydraulic lift, tools on wall, single work light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 修车】女人穿油渍黑丝袜配工装靴，男人穿工装，按在液压升降机上', image_prompt: 'Vertical full-body front wide establishing shot, woman in short black leather jacket over tight red bodysuit, oil-stained sheer black thigh-high stockings with reinforced toes, black stiletto work boots with steel toe caps, silver chain belt at waist, man in dark work coveralls pins her against hydraulic lift, heavy leather work gloves on his hands' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧抓头发粗暴亲吻，用沾油的扳手抵她下巴', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair hard with one leather-gloved hand and holds an oil-stained wrench under her chin with the other, forcing rough clothed kiss, leather jacket half off' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按机】双手被弹力绳绑在升降机臂上，隔着红衣打屁股', image_prompt: 'Vertical side profile low-angle medium shot, her wrists bound to hydraulic lift arm with bungee cord, man wearing heavy leather work gloves spanks her over red bodysuit, oil-stained stockings visible' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩服】红衣撩到腰间，油渍黑丝袜和蕾丝内裤清晰', image_prompt: 'Vertical three-quarter rear low-angle wide shot, red bodysuit unzipped to waist, oil-stained sheer black stockings with reinforced toes and black lace thong visible, wrenches on wall in background' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在升降机上，站姿后入，麻绳当牵引', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man wearing leather gloves enters her from behind against hydraulic lift, bungee cord pulling her hands up, standing rear entry, work boots visible' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 举起】抬起双腿悬空站姿插入在车底，乳胶手套掐喉咙', image_prompt: 'Vertical side medium low-angle shot, he lifts both her legs and fucks her under car, latex glove hand around her throat, oil-stained black stockings and steel-toe work boots visible' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 地面】四肢着地在车库地板上，激烈后入打屁股，麻绳仍绑', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours on garage floor with oil-stained stockings, man behind her in doggy while spanking with leather glove, bungee cord around her wrists' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她汗湿的脸和工具墙在背景中', image_prompt: 'Vertical three-quarter front medium wide shot, her sweat-glistening face with oil smudge on cheek, wrenches and screwdrivers on wall in background, leather glove fingers in her hair' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和车库地板，油渍黑丝袜上沾精液', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and garage floor, cum dripping down onto oil-stained sheer black stockings, work boots visible' },
    ]
  },
  {
    id: 'chef_assistant',
    title: 'Chef and Assistant',
    titleZh: '厨师与助手（餐厅后厨）',
    category: '角色扮演',
    description: '厨师与助手餐厅后厨中的激情剧情，配黑丝袜、围裙绑带、餐巾SM元素',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, the woman wearing fitted white chef jacket with rolled sleeves, short black pencil skirt, sheer black thigh-high stockings with lace tops held up by thin black garter straps, black patent leather platform heels, white chef hat slightly askew, key SM-chef props: white cotton kitchen apron with long ties used as bondage straps, wooden cooking spoon as spanking tool, white cotton towel as blindfold, copper pots hanging from ceiling as frame, empty restaurant kitchen at night, stainless steel counters, pots and pans, single overhead light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 备餐】女人穿白厨师服黑丝袜配围裙，男人穿厨师服，按在不锈钢台面上', image_prompt: 'Vertical full-body front wide establishing shot, woman in fitted white chef jacket with rolled sleeves and short black pencil skirt, sheer black thigh-high stockings with lace tops visible below hem, black patent platform heels, white chef hat slightly askew, white apron tied at waist, man in chef whites pins her against stainless steel counter' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧抓头发粗暴亲吻，用白餐巾蒙住她眼睛', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair hard and forces rough clothed kiss while wrapping white cotton kitchen towel around her eyes as blindfold, chef jacket half open' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按台】双手被围裙带绑在台面钩上，木勺隔着白服打屁股', image_prompt: 'Vertical side profile low-angle medium shot, her wrists bound to counter hooks with white apron ties, man uses wooden cooking spoon to spank her over chef jacket, black stockings visible' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩裙】黑裙撩到腰间，黑色吊袜带和蕾丝内裤清晰', image_prompt: 'Vertical three-quarter rear low-angle wide shot, black pencil skirt hiked up to waist, thin black garter straps and sheer black stockings with lace tops and white lace thong visible, copper pots in background' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】传教士在不锈钢台面上，激烈插入，餐巾仍蒙眼', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man spreads her legs and fucks her hard in missionary on stainless steel counter, white towel blindfold still in place, apron ties binding her wrists, platform heels visible' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 翻转】翻身四肢着地在台面上，激烈后入拉头发', image_prompt: 'Vertical side medium low-angle shot, he flips her onto all fours on counter and takes her in aggressive doggy while pulling her hair, blindfold still on, black stockings framing her body' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 地面】四肢着地在厨房地板上，激烈后入打屁股，木勺', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours on kitchen floor with black stockings, man behind her in doggy while spanking with wooden cooking spoon, apron ties around her wrists' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她被蒙眼的脸和晃动的不锈钢厨具', image_prompt: 'Vertical three-quarter front medium wide shot, her blindfolded face with white towel, chef hat fallen off, copper pots and stainless steel implements swinging in background' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和台面上，白色围裙带沾精液', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and counter, cum dripping onto white apron ties and black stockings' },
    ]
  },
  {
    id: 'painter_model',
    title: 'Painter and Model',
    titleZh: '画家与模特（画室）',
    category: '角色扮演',
    description: '画家与模特画室中的激情剧情，配丝绸丝巾、丝绒长手套、画架绳SM元素',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, the woman wearing sheer ivory silk wrap dress loosely tied, sheer ivory thigh-high stockings with silk ribbon garters tied in small bows, ivory satin pointe ballet flats, ivory silk scarf loosely draped around neck, hair adorned with small white flower, key SM-artist props: long silk painter scarf as blindfold, velvet opera gloves on his hands, paint-stained canvas rope as soft restraint, wooden artist mannequin as prop, empty artist studio at night, easel, paint-stained floor, single warm lamp, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 作画】女人穿象牙丝绸裙配丝巾和丝袜，男人穿沾颜料的衬衫，按在画架前', image_prompt: 'Vertical full-body front wide establishing shot, woman in sheer ivory silk wrap dress loosely tied, ivory thigh-high stockings with silk ribbon garters tied in small bows visible, ivory satin ballet flats, ivory silk scarf draped around neck, man in paint-stained shirt pins her against easel' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 蒙眼】用丝绸围巾蒙住她眼睛，粗暴亲吻，天鹅绒手套抚摸她脸颊', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man wraps her ivory silk scarf around her eyes as blindfold and forces rough clothed kiss, velvet opera glove fingers stroking her cheek, sheer dress draping off one shoulder' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按架】双手被画架绳绑在画架腿上，戴天鹅绒手套隔着丝绸裙打屁股', image_prompt: 'Vertical side profile low-angle medium shot, her wrists bound to easel legs with paint-stained canvas rope, man wearing dark velvet opera gloves spanks her over sheer silk dress, silk ribbon garters visible' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 撩裙】丝绸裙撩到腰间，丝带吊袜带和蕾丝内裤清晰', image_prompt: 'Vertical three-quarter rear low-angle wide shot, sheer ivory wrap dress hiked up to waist, ivory silk ribbon garters with small bows and sheer ivory stockings with black lace thong visible, paint palette on table' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】传教士在画架前，激烈插入，天鹅绒手套掐她下颌', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man wearing velvet opera gloves spreads her legs and fucks her hard in missionary on canvas drop cloth in front of easel, blindfold still in place, silk ribbon garters visible' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 翻转】翻身四肢着地在画布上，激烈后入拉头发', image_prompt: 'Vertical side medium low-angle shot, he flips her onto all fours on paint-splattered canvas and takes her in aggressive doggy while pulling her hair, blindfold slipping, velvet gloves on his hands, silk stockings framing' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 地面】四肢着地在颜料地板上，激烈后入打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours on paint-stained floor with ivory stockings, man behind her in doggy while spanking with velvet glove, canvas rope still around her wrists' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她被蒙眼的脸和画布在背景中', image_prompt: 'Vertical three-quarter front medium wide shot, her blindfolded face with ivory silk scarf, velvet opera glove fingers gripping her chin, paint-stained canvas and easel in background' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和画布上，丝带吊袜带上沾精液', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates across her lower back and paint-splattered canvas, cum dripping onto silk ribbon garters and ivory stockings' },
    ]
  },
  {
    id: 'eiffel_tower',
    title: 'Eiffel Tower Observation Deck',
    titleZh: '巴黎埃菲尔铁塔观景台',
    category: '著名景点',
    description: '巴黎埃菲尔铁塔观景台中的多姿势露出剧情，肛塞特写镜头，配丝袜手套项链等配饰',
    basePrompt: `cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, each panel is its own distinct moment, same setting and same subject across all 9 panels, consistent young asian woman across all 9 panels (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes), realistic skin texture with subtle pores, anatomically correct female body with soft natural curves, identical character face and body proportions preserved in every panel, solo female character only — no man, Eiffel Tower observation deck at night, Paris city lights below, metal lattice structure, cold wind, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look`,
    panels: [
            { panel_number: 1, scene_description: `【第1镜 · 正面全身·完整穿着】`, image_prompt: `Vertical full-body front wide establishing shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) wearing elegant black evening gown with matching long coat, heels, layered pearl earrings, tulle opera cape, standing front-facing in full elegant outfit with all accessories visible, hands resting naturally at her sides, soft confident eye contact toward camera, Eiffel Tower observation deck at night, Paris city lights below, metal lattice structure, cold wind, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 2, scene_description: `【第2镜 · 提裙转圈·三/四后背远景】`, image_prompt: `Vertical three-quarter rear high-angle wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in elegant black evening gown with matching long coat, heels, layered pearl earrings, tulle opera cape, standing three-quarter rear, lifting the side of her gown with one hand and turning to glance back over her shoulder, one foot pointed in mid-pivot, Eiffel Tower observation deck at night, Paris city lights below, metal lattice structure, cold wind, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 3, scene_description: `【第3镜 · 侧坐石栏·侧低角中景】`, image_prompt: `Vertical side profile low-angle medium shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in elegant black evening gown with matching long coat, heels, layered pearl earrings, tulle opera cape, sitting on a stone ledge in side profile, one leg crossed over the other, one hand holding the hem of her gown, long hair cascading over her shoulder, Eiffel Tower observation deck at night, Paris city lights below, metal lattice structure, cold wind, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 4, scene_description: `【第4镜 · 弯腰背对·低角远景】`, image_prompt: `Vertical three-quarter rear low-angle wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in elegant black evening gown with matching long coat, heels, layered pearl earrings, tulle opera cape with gown pooled at her feet and lower back exposed, bending forward three-quarter rear low-angle wide, both hands gripping a railing, the gown pooled at her feet revealing her lower back and the curve of her buttocks, large silver metallic butt plug with flared base and stem visible between her buttocks, Eiffel Tower observation deck at night, Paris city lights below, metal lattice structure, cold wind, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 5, scene_description: `【第5镜 · 跪地双手合十·俯拍】`, image_prompt: `Vertical overhead bird's-eye wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in elegant black evening gown with matching long coat, heels, layered pearl earrings, tulle opera cape (jacket half-off shoulders, gown lifted to her waist), kneeling with palms together, kneeling upright on the stone floor, palms pressed together in prayer, head slightly bowed, full frontal wide view from above, large silver metallic butt plug with flared base and stem visible between her buttocks, Eiffel Tower observation deck at night, Paris city lights below, metal lattice structure, cold wind, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 6, scene_description: `【第6镜 · 蹲姿单膝跪·侧低角】`, image_prompt: `Vertical side medium low-angle shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude from the waist down, squatting on one knee side low-angle medium, the other foot planted flat, one hand on her thigh, looking up at the camera from beneath lowered lashes, large silver metallic butt plug with flared base and stem visible between her buttocks, Eiffel Tower observation deck at night, Paris city lights below, metal lattice structure, cold wind, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 7, scene_description: `【第7镜 · 站姿抬下巴·越肩】`, image_prompt: `Vertical over-the-shoulder wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude, standing facing the camera with chin lifted, one hand resting on her collarbone, photographed from over her own shoulder, full wide view, large silver metallic butt plug with flared base and stem visible between her buttocks, Eiffel Tower observation deck at night, Paris city lights below, metal lattice structure, cold wind, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 8, scene_description: `【第8镜 · 一脚踏上台阶·三/四正面】`, image_prompt: `Vertical three-quarter front medium wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude, one foot stepping up onto a stone step, the other leg trailing behind, three-quarter front wide shot, gown swaying with motion, large silver metallic butt plug with flared base and stem visible between her buttocks, Eiffel Tower observation deck at night, Paris city lights below, metal lattice structure, cold wind, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 9, scene_description: `【第9镜 · 仰卧石地·剪影远景】`, image_prompt: `Vertical silhouette wide shot from behind, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude, lying on her back on the stone ground with arms outstretched, silhouette wide shot from behind, legs slightly parted, gown fanned out beneath her, large silver metallic butt plug with flared base and stem visible between her buttocks, head thrown back in climax, Eiffel Tower observation deck at night, Paris city lights below, metal lattice structure, cold wind, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
    ]
  },

  {
    id: 'times_square',
    title: 'Times Square Night Exhibitionism',
    titleZh: '纽约时代广场夜景露出',
    category: '著名景点',
    description: '纽约时代广场夜景中的多姿势露出剧情，跳蛋塞入阴部特写镜头，配帽子丝袜手套项链等配饰',
    basePrompt: `cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, each panel is its own distinct moment, same setting and same subject across all 9 panels, consistent young asian woman across all 9 panels (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes), realistic skin texture with subtle pores, anatomically correct female body with soft natural curves, identical character face and body proportions preserved in every panel, solo female character only — no man, Times Square New York at night setting, giant glowing neon billboards, bright colorful LED screens, bustling crowds of pedestrians in soft bokeh background, urban night atmosphere, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look`,
    panels: [
            { panel_number: 1, scene_description: `【第1镜 · 正面全身·完整穿着】`, image_prompt: `Vertical full-body front wide establishing shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) wearing red satin cocktail dress with plunging neckline, long satin gloves, stiletto heels, drop earrings, standing front-facing in full elegant outfit with all accessories visible, hands resting naturally at her sides, soft confident eye contact toward camera, Times Square New York at night, neon billboards, yellow taxi lights, bright billboards, crowds blurred far away, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 2, scene_description: `【第2镜 · 提裙转圈·三/四后背远景】`, image_prompt: `Vertical three-quarter rear high-angle wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in red satin cocktail dress with plunging neckline, long satin gloves, stiletto heels, drop earrings, standing three-quarter rear, lifting the side of her gown with one hand and turning to glance back over her shoulder, one foot pointed in mid-pivot, Times Square New York at night, neon billboards, yellow taxi lights, bright billboards, crowds blurred far away, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 3, scene_description: `【第3镜 · 侧坐石栏·侧低角中景】`, image_prompt: `Vertical side profile low-angle medium shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in red satin cocktail dress with plunging neckline, long satin gloves, stiletto heels, drop earrings, sitting on a stone ledge in side profile, one leg crossed over the other, one hand holding the hem of her gown, long hair cascading over her shoulder, Times Square New York at night, neon billboards, yellow taxi lights, bright billboards, crowds blurred far away, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 4, scene_description: `【第4镜 · 弯腰背对·低角远景】`, image_prompt: `Vertical three-quarter rear low-angle wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in red satin cocktail dress with plunging neckline, long satin gloves, stiletto heels, drop earrings with gown pooled at her feet and lower back exposed, bending forward three-quarter rear low-angle wide, both hands gripping a railing, the gown pooled at her feet revealing her lower back and the curve of her buttocks, large silver metallic butt plug with flared base and stem visible between her buttocks, Times Square New York at night, neon billboards, yellow taxi lights, bright billboards, crowds blurred far away, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 5, scene_description: `【第5镜 · 跪地双手合十·俯拍】`, image_prompt: `Vertical overhead bird's-eye wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in red satin cocktail dress with plunging neckline, long satin gloves, stiletto heels, drop earrings (jacket half-off shoulders, gown lifted to her waist), kneeling with palms together, kneeling upright on the stone floor, palms pressed together in prayer, head slightly bowed, full frontal wide view from above, large silver metallic butt plug with flared base and stem visible between her buttocks, Times Square New York at night, neon billboards, yellow taxi lights, bright billboards, crowds blurred far away, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 6, scene_description: `【第6镜 · 蹲姿单膝跪·侧低角】`, image_prompt: `Vertical side medium low-angle shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude from the waist down, squatting on one knee side low-angle medium, the other foot planted flat, one hand on her thigh, looking up at the camera from beneath lowered lashes, large silver metallic butt plug with flared base and stem visible between her buttocks, Times Square New York at night, neon billboards, yellow taxi lights, bright billboards, crowds blurred far away, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 7, scene_description: `【第7镜 · 站姿抬下巴·越肩】`, image_prompt: `Vertical over-the-shoulder wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude, standing facing the camera with chin lifted, one hand resting on her collarbone, photographed from over her own shoulder, full wide view, large silver metallic butt plug with flared base and stem visible between her buttocks, Times Square New York at night, neon billboards, yellow taxi lights, bright billboards, crowds blurred far away, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 8, scene_description: `【第8镜 · 一脚踏上台阶·三/四正面】`, image_prompt: `Vertical three-quarter front medium wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude, one foot stepping up onto a stone step, the other leg trailing behind, three-quarter front wide shot, gown swaying with motion, large silver metallic butt plug with flared base and stem visible between her buttocks, Times Square New York at night, neon billboards, yellow taxi lights, bright billboards, crowds blurred far away, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 9, scene_description: `【第9镜 · 仰卧石地·剪影远景】`, image_prompt: `Vertical silhouette wide shot from behind, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude, lying on her back on the stone ground with arms outstretched, silhouette wide shot from behind, legs slightly parted, gown fanned out beneath her, large silver metallic butt plug with flared base and stem visible between her buttocks, head thrown back in climax, Times Square New York at night, neon billboards, yellow taxi lights, bright billboards, crowds blurred far away, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
    ]
  },

  {
    id: 'great_wall',
    title: 'Great Wall of China',
    titleZh: '北京长城城墙',
    category: '著名景点',
    description: '北京长城城墙中的多姿势露出剧情，跳蛋塞入阴部特写镜头，配发饰丝巾披肩等配饰',
    basePrompt: `cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, each panel is its own distinct moment, same setting and same subject across all 9 panels, consistent young asian woman across all 9 panels (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes), realistic skin texture with subtle pores, anatomically correct female body with soft natural curves, identical character face and body proportions preserved in every panel, solo female character only — no man, Great Wall of China at night, ancient stone walls, mountains in distance, single lantern light, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look`,
    panels: [
            { panel_number: 1, scene_description: `【第1镜 · 正面全身·完整穿着】`, image_prompt: `Vertical full-body front wide establishing shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) wearing white silk cheongsam qipao with golden phoenix embroidery, white fur shawl, pearl choker, silk hair flower, standing front-facing in full elegant outfit with all accessories visible, hands resting naturally at her sides, soft confident eye contact toward camera, Great Wall of China at night, stone watchtowers, mountain silhouettes, lantern light along the wall, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 2, scene_description: `【第2镜 · 提裙转圈·三/四后背远景】`, image_prompt: `Vertical three-quarter rear high-angle wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in white silk cheongsam qipao with golden phoenix embroidery, white fur shawl, pearl choker, silk hair flower, standing three-quarter rear, lifting the side of her gown with one hand and turning to glance back over her shoulder, one foot pointed in mid-pivot, Great Wall of China at night, stone watchtowers, mountain silhouettes, lantern light along the wall, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 3, scene_description: `【第3镜 · 侧坐石栏·侧低角中景】`, image_prompt: `Vertical side profile low-angle medium shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in white silk cheongsam qipao with golden phoenix embroidery, white fur shawl, pearl choker, silk hair flower, sitting on a stone ledge in side profile, one leg crossed over the other, one hand holding the hem of her gown, long hair cascading over her shoulder, Great Wall of China at night, stone watchtowers, mountain silhouettes, lantern light along the wall, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 4, scene_description: `【第4镜 · 弯腰背对·低角远景】`, image_prompt: `Vertical three-quarter rear low-angle wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in white silk cheongsam qipao with golden phoenix embroidery, white fur shawl, pearl choker, silk hair flower with gown pooled at her feet and lower back exposed, bending forward three-quarter rear low-angle wide, both hands gripping a railing, the gown pooled at her feet revealing her lower back and the curve of her buttocks, small rose-gold clit suction device with thin transparent air hose visible between her buttocks, Great Wall of China at night, stone watchtowers, mountain silhouettes, lantern light along the wall, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 5, scene_description: `【第5镜 · 跪地双手合十·俯拍】`, image_prompt: `Vertical overhead bird's-eye wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in white silk cheongsam qipao with golden phoenix embroidery, white fur shawl, pearl choker, silk hair flower (jacket half-off shoulders, gown lifted to her waist), kneeling with palms together, kneeling upright on the stone floor, palms pressed together in prayer, head slightly bowed, full frontal wide view from above, small rose-gold clit suction device with thin transparent air hose visible between her buttocks, Great Wall of China at night, stone watchtowers, mountain silhouettes, lantern light along the wall, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 6, scene_description: `【第6镜 · 蹲姿单膝跪·侧低角】`, image_prompt: `Vertical side medium low-angle shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude from the waist down, squatting on one knee side low-angle medium, the other foot planted flat, one hand on her thigh, looking up at the camera from beneath lowered lashes, small rose-gold clit suction device with thin transparent air hose visible between her buttocks, Great Wall of China at night, stone watchtowers, mountain silhouettes, lantern light along the wall, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 7, scene_description: `【第7镜 · 站姿抬下巴·越肩】`, image_prompt: `Vertical over-the-shoulder wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude, standing facing the camera with chin lifted, one hand resting on her collarbone, photographed from over her own shoulder, full wide view, small rose-gold clit suction device with thin transparent air hose visible between her buttocks, Great Wall of China at night, stone watchtowers, mountain silhouettes, lantern light along the wall, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 8, scene_description: `【第8镜 · 一脚踏上台阶·三/四正面】`, image_prompt: `Vertical three-quarter front medium wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude, one foot stepping up onto a stone step, the other leg trailing behind, three-quarter front wide shot, gown swaying with motion, small rose-gold clit suction device with thin transparent air hose visible between her buttocks, Great Wall of China at night, stone watchtowers, mountain silhouettes, lantern light along the wall, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 9, scene_description: `【第9镜 · 仰卧石地·剪影远景】`, image_prompt: `Vertical silhouette wide shot from behind, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude, lying on her back on the stone ground with arms outstretched, silhouette wide shot from behind, legs slightly parted, gown fanned out beneath her, small rose-gold clit suction device with thin transparent air hose visible between her buttocks, head thrown back in climax, Great Wall of China at night, stone watchtowers, mountain silhouettes, lantern light along the wall, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
    ]
  },

  {
    id: 'colosseum',
    title: 'Roman Colosseum',
    titleZh: '罗马斗兽场内部',
    category: '著名景点',
    description: '罗马斗兽场内部中的多姿势露出剧情，肛塞特写镜头，配凉鞋腰带等配饰',
    basePrompt: `cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, each panel is its own distinct moment, same setting and same subject across all 9 panels, consistent young asian woman across all 9 panels (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes), realistic skin texture with subtle pores, anatomically correct female body with soft natural curves, identical character face and body proportions preserved in every panel, solo female character only — no man, Roman Colosseum at night, ancient stone arches, single torch light, soft warm glow, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look`,
    panels: [
            { panel_number: 1, scene_description: `【第1镜 · 正面全身·完整穿着】`, image_prompt: `Vertical full-body front wide establishing shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) wearing ivory toga-style draped dress with golden sash, gold cuff bracelets, leather sandals with ankle straps, standing front-facing in full elegant outfit with all accessories visible, hands resting naturally at her sides, soft confident eye contact toward camera, Roman Colosseum interior at night, ancient stone arches, dim torch light, weathered travertine walls, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 2, scene_description: `【第2镜 · 提裙转圈·三/四后背远景】`, image_prompt: `Vertical three-quarter rear high-angle wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in ivory toga-style draped dress with golden sash, gold cuff bracelets, leather sandals with ankle straps, standing three-quarter rear, lifting the side of her gown with one hand and turning to glance back over her shoulder, one foot pointed in mid-pivot, Roman Colosseum interior at night, ancient stone arches, dim torch light, weathered travertine walls, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 3, scene_description: `【第3镜 · 侧坐石栏·侧低角中景】`, image_prompt: `Vertical side profile low-angle medium shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in ivory toga-style draped dress with golden sash, gold cuff bracelets, leather sandals with ankle straps, sitting on a stone ledge in side profile, one leg crossed over the other, one hand holding the hem of her gown, long hair cascading over her shoulder, Roman Colosseum interior at night, ancient stone arches, dim torch light, weathered travertine walls, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 4, scene_description: `【第4镜 · 弯腰背对·低角远景】`, image_prompt: `Vertical three-quarter rear low-angle wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in ivory toga-style draped dress with golden sash, gold cuff bracelets, leather sandals with ankle straps with gown pooled at her feet and lower back exposed, bending forward three-quarter rear low-angle wide, both hands gripping a railing, the gown pooled at her feet revealing her lower back and the curve of her buttocks, large silver jeweled butt plug with decorative gem and metallic stem visible between her buttocks, Roman Colosseum interior at night, ancient stone arches, dim torch light, weathered travertine walls, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 5, scene_description: `【第5镜 · 跪地双手合十·俯拍】`, image_prompt: `Vertical overhead bird's-eye wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in ivory toga-style draped dress with golden sash, gold cuff bracelets, leather sandals with ankle straps (jacket half-off shoulders, gown lifted to her waist), kneeling with palms together, kneeling upright on the stone floor, palms pressed together in prayer, head slightly bowed, full frontal wide view from above, large silver jeweled butt plug with decorative gem and metallic stem visible between her buttocks, Roman Colosseum interior at night, ancient stone arches, dim torch light, weathered travertine walls, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 6, scene_description: `【第6镜 · 蹲姿单膝跪·侧低角】`, image_prompt: `Vertical side medium low-angle shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude from the waist down, squatting on one knee side low-angle medium, the other foot planted flat, one hand on her thigh, looking up at the camera from beneath lowered lashes, large silver jeweled butt plug with decorative gem and metallic stem visible between her buttocks, Roman Colosseum interior at night, ancient stone arches, dim torch light, weathered travertine walls, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 7, scene_description: `【第7镜 · 站姿抬下巴·越肩】`, image_prompt: `Vertical over-the-shoulder wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude, standing facing the camera with chin lifted, one hand resting on her collarbone, photographed from over her own shoulder, full wide view, large silver jeweled butt plug with decorative gem and metallic stem visible between her buttocks, Roman Colosseum interior at night, ancient stone arches, dim torch light, weathered travertine walls, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 8, scene_description: `【第8镜 · 一脚踏上台阶·三/四正面】`, image_prompt: `Vertical three-quarter front medium wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude, one foot stepping up onto a stone step, the other leg trailing behind, three-quarter front wide shot, gown swaying with motion, large silver jeweled butt plug with decorative gem and metallic stem visible between her buttocks, Roman Colosseum interior at night, ancient stone arches, dim torch light, weathered travertine walls, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 9, scene_description: `【第9镜 · 仰卧石地·剪影远景】`, image_prompt: `Vertical silhouette wide shot from behind, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude, lying on her back on the stone ground with arms outstretched, silhouette wide shot from behind, legs slightly parted, gown fanned out beneath her, large silver jeweled butt plug with decorative gem and metallic stem visible between her buttocks, head thrown back in climax, Roman Colosseum interior at night, ancient stone arches, dim torch light, weathered travertine walls, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
    ]
  },

  {
    id: 'pyramids',
    title: 'Egyptian Pyramids Twin Lesbians',
    titleZh: '埃及金字塔双女主露出',
    category: '著名景点',
    description: '埃及金字塔脚下双女主（亚裔+白裔，差异化外貌）从相遇→亲热→互舔→磨镜→假阳具→共高潮的完整9格分镜',
    basePrompt: `cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, each panel is its own distinct moment, same setting and same two female subjects across all 9 panels, two distinct consistent characters preserved in every panel: [FIRST — young Asian woman, Korean ethnicity, fair warm-beige porcelain skin, long silky straight black hair past her shoulders, dark almond eyes, delicate natural facial features, soft face contour, slim graceful build]; [SECOND — young Caucasian woman, Western European features, light ivory skin with subtle freckles, shoulder-length wavy auburn hair, light hazel-green eyes, slightly taller and more athletic build]; identical face and body proportions preserved in every panel, anatomically correct female bodies with soft natural curves, female-female duo only — no man, NEVER two men, Egyptian pyramids at night, massive stone blocks, desert wind, single lantern light, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, CRITICAL VARIETY DIRECTIVE: each of the 9 panels must show a completely different camera angle, body pose, and physical action — NEVER repeat the same pose, body contact must vary between standing/kneeling/sitting/lying/oral/grinding/strap-on, camera angles must rotate between front-view / side-view / rear-view / overhead-view / low-angle / high-angle / over-the-shoulder, NEVER generate two panels that look identical`,
    panels: [
            { panel_number: 1, scene_description: `【第1镜 · 双女主·正面全身·完整穿着】`, image_prompt: `Vertical full-body front wide establishing shot, EXACTLY TWO women — one Asian (Korean, black hair) + one Caucasian (Western European, auburn hair) — NEVER a man, identical character faces preserved in every panel, both standing front-facing side by side, the Asian woman in bronze silk Egyptian-style sheath dress with beaded collar, kohl-rimmed eyes, gold arm cuffs, ankle boots, the Caucasian woman in ivory linen wrap dress with golden sash, leather gladiator sandals, copper anklets, complete outfits with hands resting naturally at their sides, soft confident eye contact toward camera, vast desert sand, distant palm oasis, ancient stone blocks, cinematic soft glow, photorealistic, 8k ultra detail, 50mm prime lens look` },
            { panel_number: 2, scene_description: `【第2镜 · 双女主·侧坐相依·亲吻】`, image_prompt: `Vertical three-quarter rear high-angle wide shot, EXACTLY TWO women — one Asian + one Caucasian, identical faces preserved in every panel, both sitting close together on a stone bench in elegant side profile pose, the Asian woman leaning in to gently kiss the Caucasian woman's neck, the Caucasian woman's hand resting on the Asian woman's knee, full outfits still on, vast desert sand, single lantern light, ancient stone blocks, cinematic soft glow, photorealistic, 8k ultra detail, 50mm prime lens look` },
            { panel_number: 3, scene_description: `【第3镜 · 双女主·背对背回眸·解衣】`, image_prompt: `Vertical side profile low-angle medium shot, EXACTLY TWO women — one Asian + one Caucasian, identical faces preserved in every panel, both standing back-to-back three-quarter rear, each glancing back over her opposite shoulder toward camera, the Asian woman unbuttoning her dress to expose one bare shoulder, the Caucasian woman's dress slipped off one shoulder revealing her collarbone, one hand resting on her hip, vast desert sand, single lantern light, cinematic soft glow, photorealistic, 8k ultra detail, 50mm prime lens look` },
            { panel_number: 4, scene_description: `【第4镜 · 双女主·并排仰卧·轻吻·鸟瞰】`, image_prompt: `Vertical three-quarter rear low-angle wide shot, EXACTLY TWO women — one Asian + one Caucasian, identical faces preserved in every panel, both lying side by side on silk cushions, faces turned toward each other sharing a tender kiss, the Asian woman's hand on the Caucasian woman's bare waist, hair fanning out around their heads, viewed from directly above, vast desert sand, single lantern light, cinematic soft glow, photorealistic, 8k ultra detail, 50mm prime lens look` },
            { panel_number: 5, scene_description: `【第5镜 · 双女主·一站一跪额头相触·磨镜起始】`, image_prompt: `Vertical overhead bird's-eye wide shot, EXACTLY TWO women — one Asian + one Caucasian, identical faces preserved in every panel, the Asian woman standing upright with her gown lifted to her waist, the Caucasian woman kneeling before her, their foreheads pressed together, the Caucasian woman's hands on the Asian woman's bare thighs, both nude from the waist down, beginning of tribbing motion, vast desert sand, single lantern light, cinematic soft glow, photorealistic, 8k ultra detail, 50mm prime lens look` },
            { panel_number: 6, scene_description: `【第6镜 · 双女主·亚女骑坐侧低角·磨镜进行】`, image_prompt: `Vertical side medium low-angle shot, EXACTLY TWO women — one Asian + one Caucasian, identical faces preserved in every panel, the Asian woman sitting astride the Caucasian woman's lap facing the camera, both nude from the waist down, the Asian woman's thighs gripping the Caucasian woman's hips, vulvas pressed together in active tribbing motion, glistening skin, contrasting skin tones clearly visible, the Caucasian woman's hands on the Asian woman's bare waist, heads tilted back in pleasure, vast desert sand, single lantern light, cinematic soft glow, photorealistic, 8k ultra detail, 50mm prime lens look` },
            { panel_number: 7, scene_description: `【第7镜 · 双女主·跪姿69互舔·侧面】`, image_prompt: `Vertical over-the-shoulder wide shot, EXACTLY TWO women — one Asian + one Caucasian, identical faces preserved in every panel, mutual 69 position viewed from the side, the Asian woman on her back on silk cushions with one leg raised, the Caucasian woman kneeling above her with her face pressed to the Asian woman's vulva performing oral sex, the Asian woman's tongue simultaneously reaching up to lick the Caucasian woman's exposed vulva from below, both nude from the waist down, glistening skin, vast desert sand, single lantern light, cinematic soft glow, photorealistic, 8k ultra detail, 50mm prime lens look` },
            { panel_number: 8, scene_description: `【第8镜 · 双女主·假阳具操作·三/四后低角】`, image_prompt: `Vertical three-quarter front medium wide shot, EXACTLY TWO women — one Asian + one Caucasian, identical faces preserved in every panel, the Asian woman bent forward at the waist gripping a stone block, nude from the waist down with bare buttocks and lower back exposed to the camera, the Caucasian woman standing behind her wearing a glossy black strap-on harness with curved purple silicone dildo, the dildo actively thrusting into the Asian woman, both with parted lips and visible moans, the Caucasian woman's hands gripping the Asian woman's hips, vast desert sand, single lantern light, cinematic soft glow, photorealistic, 8k ultra detail, 50mm prime lens look` },
            { panel_number: 9, scene_description: `【第9镜 · 双女主·共同高潮·剪影远景】`, image_prompt: `Vertical silhouette wide shot from behind, EXACTLY TWO women — one Asian + one Caucasian, identical faces preserved in every panel, both standing close together embracing with arms around each other, heads thrown back in shared climax, mouths open, glossy black strap-on harness still buckled around the Caucasian woman's hips with curved purple silicone dildo visible, contrasting skin tones and hair lit only by lantern glow, vast desert sand, pyramid silhouettes in background, cinematic soft glow, photorealistic, 8k ultra detail, 50mm prime lens look` },
    ]
  },

  {
    id: 'sydney_opera',
    title: 'Sydney Opera House Steps',
    titleZh: '悉尼歌剧院台阶',
    category: '著名景点',
    description: '悉尼歌剧院台阶中的多场景露出剧情，配珍珠项链耳环等配饰，多样化场景设置',
    basePrompt: `cinematic storyboard grid, 9:16 vertical, 3×3 grid, consistent young asian woman, realistic skin texture, solo female, no man, CRITICAL DIVERSITY: each panel must have completely different setting angle pose and action — different times of day, different locations around Opera House, different costumes, different activities`,
    panels: [
            { panel_number: 1, scene_description: `【第1镜 · 正面全身·完整穿着·日景】`, image_prompt: `Vertical full-body front wide shot, young asian woman in sky-blue silk evening dress with floral appliqués, pearl drop earrings, white satin heels, standing front-facing at Opera House grand entrance steps in daylight, tourists and locals walking behind her, harbor bridge in background, natural sunlight, Sydney blue sky, photorealistic, 8k` },
            { panel_number: 2, scene_description: `【第2镜 · 提裙转圈·台阶中央·黄昏】`, image_prompt: `Vertical three-quarter rear high-angle shot, woman in coral silk gown with sequin trim, spinning on middle tier of Opera House steps at golden hour, dress hem lifted with one hand, hair flowing with breeze, harbor waters glowing orange and pink, Circular Quay ferries in background, photorealistic, 8k` },
            { panel_number: 3, scene_description: `【第3镜 · 侧坐观海·岩石区·傍晚】`, image_prompt: `Vertical side profile low-angle medium shot, woman in emerald velvet dress, sitting on stone wall at The Rocks district with Sydney Harbour behind her, one leg crossed elegantly, hand touching pearl necklace, evening city lights beginning to glow, food market stalls nearby, photorealistic, 8k` },
            { panel_number: 4, scene_description: `【第4镜 · 弯腰远眺·海港大桥·夕阳】`, image_prompt: `Vertical three-quarter rear low-angle wide shot, woman in white silk blouse with black midi skirt, leaning on railing at lower promenade, Sydney Harbour Bridge spanning behind her in dramatic sunset colors, ferry boats passing below, warm orange sunset lighting, photorealistic, 8k` },
            { panel_number: 5, scene_description: `【第5镜 · 漫步台阶·植物园方向·清晨】`, image_prompt: `Vertical overhead bird's-eye shot, woman in lavender silk wrap dress, walking down curved walkway toward Royal Botanic Gardens at dawn, morning joggers passing by, Opera House shell roofs in morning light, dewy grass, soft pink and gold sunrise colors, photorealistic, 8k` },
            { panel_number: 6, scene_description: `【第6镜 · 蹲姿观花·环形码头·午后】`, image_prompt: `Vertical side medium low-angle shot, woman in yellow sundress with straw hat, crouching near flower beds at Circular Quay fountain, one hand touching tropical flowers, cruise ships docked nearby, bright midday sun, tourists with selfie sticks in background, photorealistic, 8k` },
            { panel_number: 7, scene_description: `【第7镜 · 站立品茶·咖啡厅外·午后】`, image_prompt: `Vertical over-the-shoulder wide shot, woman in cream lace top with high-waisted jeans, standing outside upscale cafe at Walsh Bay, holding takeaway coffee cup, Opera House shell roof visible over buildings, city skyline backdrop, afternoon light, photorealistic, 8k` },
            { panel_number: 8, scene_description: `【第8镜 · 踏上台阶·观景平台·蓝调】`, image_prompt: `Vertical three-quarter front medium wide shot, woman in black cocktail dress with silver jewelry, climbing upper tier of Opera House steps at blue hour, city lights of Sydney coming alive, harbor glitter reflection, one hand on decorative railing, dramatic twilight sky, photorealistic, 8k` },
            { panel_number: 9, scene_description: `【第9镜 · 夜色剪影·栏杆旁·夜景】`, image_prompt: `Vertical silhouette wide shot from side, woman in white silk slip dress, standing at harbor railing at night with Opera House illuminated behind her, city skyline glittering, harbor bridge lights reflecting in water, romantic evening atmosphere, stars visible, couple of boats passing with lights, photorealistic, 8k` },
    ]
  },

  {
    id: 'taj_mahal',
    title: 'Taj Mahal Twin Lesbians',
    titleZh: '印度泰姬陵双女主露出',
    category: '著名景点',
    description: '印度泰姬陵花园双女主（亚裔+白裔，差异化外貌）从相遇→亲热→互舔→磨镜→假阳具→共高潮的完整9格分镜',
    basePrompt: `cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, each panel is its own distinct moment, same setting and same two female subjects across all 9 panels, two distinct consistent characters preserved in every panel: [FIRST — young Asian woman, Chinese ethnicity, fair warm-beige porcelain skin, long silky straight black hair to mid-back, dark almond eyes, soft face contour, slim graceful build]; [SECOND — young Caucasian woman, Eastern European features, light ivory skin, short curly platinum-blonde bob haircut, light blue eyes, slightly taller and slimmer build]; identical face and body proportions preserved in every panel, anatomically correct female bodies with soft natural curves, female-female duo only — no man, NEVER two men, Taj Mahal gardens at night, white marble dome, reflecting pool, single lantern light, soft moonlight on marble, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, CRITICAL VARIETY DIRECTIVE: each of the 9 panels must show a completely different camera angle, body pose, and physical action — NEVER repeat the same pose, body contact must vary between standing/kneeling/sitting/lying/oral/grinding/strap-on, camera angles must rotate between front-view / side-view / rear-view / overhead-view / low-angle / high-angle / over-the-shoulder, NEVER generate two panels that look identical`,
    panels: [
            { panel_number: 1, scene_description: `【第1镜 · 双女主·正面全身·完整穿着】`, image_prompt: `Vertical full-body front wide establishing shot, EXACTLY TWO women — one Asian (Chinese, black hair) + one Caucasian (Eastern European, platinum-blonde bob), identical faces preserved in every panel, both standing front-facing side by side, the Asian woman in ivory silk lehenga choli with golden threadwork, sheer dupatta scarf, kundan jewelry, gold maang tikka, the Caucasian woman in pale sage silk saree with silver border, diamond drop earrings, pearl choker, complete outfits with hands resting naturally at their sides, soft confident eye contact toward camera, white marble domes, reflecting pool, soft moonlight on marble, cinematic soft glow, photorealistic, 8k ultra detail, 50mm prime lens look` },
            { panel_number: 2, scene_description: `【第2镜 · 双女主·侧坐相依·亲吻】`, image_prompt: `Vertical three-quarter rear high-angle wide shot, EXACTLY TWO women — one Asian + one Caucasian, identical faces preserved in every panel, both sitting close together on a marble ledge in elegant side profile pose, the Caucasian woman leaning in to gently kiss the Asian woman's neck, the Asian woman's hand resting on the Caucasian woman's knee, full outfits still on, white marble domes, reflecting pool, soft moonlight on marble, cinematic soft glow, photorealistic, 8k ultra detail, 50mm prime lens look` },
            { panel_number: 3, scene_description: `【第3镜 · 双女主·背对背回眸·解衣】`, image_prompt: `Vertical side profile low-angle medium shot, EXACTLY TWO women — one Asian + one Caucasian, identical faces preserved in every panel, both standing back-to-back three-quarter rear, each glancing back over her opposite shoulder toward camera, the Asian woman's dupatta slipping off one shoulder, the Caucasian woman's saree loosened at the waist to expose her collarbone, one hand raised touching her own neck, white marble domes, reflecting pool, soft moonlight on marble, cinematic soft glow, photorealistic, 8k ultra detail, 50mm prime lens look` },
            { panel_number: 4, scene_description: `【第4镜 · 双女主·并排仰卧·轻吻·鸟瞰】`, image_prompt: `Vertical three-quarter rear low-angle wide shot, EXACTLY TWO women — one Asian + one Caucasian, identical faces preserved in every panel, both lying side by side on silk cushions on a marble platform, faces turned toward each other sharing a tender kiss, the Caucasian woman's hand on the Asian woman's bare waist, hair fanning out around their heads, viewed from directly above, white marble domes, reflecting pool, soft moonlight on marble, cinematic soft glow, photorealistic, 8k ultra detail, 50mm prime lens look` },
            { panel_number: 5, scene_description: `【第5镜 · 双女主·一站一跪额头相触·磨镜起始】`, image_prompt: `Vertical overhead bird's-eye wide shot, EXACTLY TWO women — one Asian + one Caucasian, identical faces preserved in every panel, the Asian woman standing upright with her lehenga lifted to her waist, the Caucasian woman kneeling before her, their foreheads pressed together, the Caucasian woman's hands on the Asian woman's bare thighs, both nude from the waist down, beginning of tribbing motion, white marble platform, reflecting pool, soft moonlight, cinematic soft glow, photorealistic, 8k ultra detail, 50mm prime lens look` },
            { panel_number: 6, scene_description: `【第6镜 · 双女主·亚女骑坐侧低角·磨镜进行】`, image_prompt: `Vertical side medium low-angle shot, EXACTLY TWO women — one Asian + one Caucasian, identical faces preserved in every panel, the Asian woman sitting astride the Caucasian woman's lap facing the camera, both nude from the waist down, the Asian woman's thighs gripping the Caucasian woman's hips, vulvas pressed together in active tribbing motion, glistening skin, contrasting skin tones clearly visible, the Caucasian woman's hands on the Asian woman's bare waist, heads tilted back in pleasure, white marble platform, reflecting pool, soft moonlight, cinematic soft glow, photorealistic, 8k ultra detail, 50mm prime lens look` },
            { panel_number: 7, scene_description: `【第7镜 · 双女主·跪姿69互舔·侧面】`, image_prompt: `Vertical over-the-shoulder wide shot, EXACTLY TWO women — one Asian + one Caucasian, identical faces preserved in every panel, mutual 69 position viewed from the side, the Caucasian woman on her back on silk cushions with one leg raised, the Asian woman kneeling above her with her face pressed to the Caucasian woman's vulva performing oral sex, the Caucasian woman's tongue simultaneously reaching up to lick the Asian woman's exposed vulva from below, both nude from the waist down, glistening skin, white marble platform, reflecting pool, soft moonlight, cinematic soft glow, photorealistic, 8k ultra detail, 50mm prime lens look` },
            { panel_number: 8, scene_description: `【第8镜 · 双女主·假阳具操作·三/四后低角】`, image_prompt: `Vertical three-quarter front medium wide shot, EXACTLY TWO women — one Asian + one Caucasian, identical faces preserved in every panel, the Asian woman bent forward at the waist gripping a marble pillar, nude from the waist down with bare buttocks and lower back exposed to the camera, the Caucasian woman standing behind her wearing a glossy black strap-on harness with curved purple silicone dildo, the dildo actively thrusting into the Asian woman, both with parted lips and visible moans, the Caucasian woman's hands gripping the Asian woman's hips, white marble platform, reflecting pool, soft moonlight, cinematic soft glow, photorealistic, 8k ultra detail, 50mm prime lens look` },
            { panel_number: 9, scene_description: `【第9镜 · 双女主·共同高潮·剪影远景】`, image_prompt: `Vertical silhouette wide shot from behind, EXACTLY TWO women — one Asian + one Caucasian, identical faces preserved in every panel, both standing close together embracing with arms around each other, heads thrown back in shared climax, mouths open, glossy black strap-on harness still buckled around the Caucasian woman's hips with curved purple silicone dildo visible, contrasting skin tones and hair lit only by lantern glow, white marble Taj Mahal silhouette in background, reflecting pool shimmer, cinematic soft glow, photorealistic, 8k ultra detail, 50mm prime lens look` },
    ]
  },

  {
    id: 'statue_liberty',
    title: 'Statue of Liberty Base',
    titleZh: '美国自由女神像基座',
    category: '著名景点',
    description: '美国自由女神像基座中的多姿势露出剧情，阴贴特写镜头，配长手套手表等配饰',
    basePrompt: `cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, each panel is its own distinct moment, same setting and same subject across all 9 panels, consistent young asian woman across all 9 panels (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes), realistic skin texture with subtle pores, anatomically correct female body with soft natural curves, identical character face and body proportions preserved in every panel, solo female character only — no man, Statue of Liberty base at night, green copper, harbor lights, single spotlight, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look`,
    panels: [
            { panel_number: 1, scene_description: `【第1镜 · 正面全身·完整穿着】`, image_prompt: `Vertical full-body front wide establishing shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) wearing flowing pale blue Grecian gown with silver belt, star crown headpiece, silver sandals, silver cuffs, standing front-facing in full elegant outfit with all accessories visible, hands resting naturally at her sides, soft confident eye contact toward camera, Statue of Liberty pedestal at night, torch glow above, harbor skyline, copper-green patina of the statue, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 2, scene_description: `【第2镜 · 提裙转圈·三/四后背远景】`, image_prompt: `Vertical three-quarter rear high-angle wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in flowing pale blue Grecian gown with silver belt, star crown headpiece, silver sandals, silver cuffs, standing three-quarter rear, lifting the side of her gown with one hand and turning to glance back over her shoulder, one foot pointed in mid-pivot, Statue of Liberty pedestal at night, torch glow above, harbor skyline, copper-green patina of the statue, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 3, scene_description: `【第3镜 · 侧坐石栏·侧低角中景】`, image_prompt: `Vertical side profile low-angle medium shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in flowing pale blue Grecian gown with silver belt, star crown headpiece, silver sandals, silver cuffs, sitting on a stone ledge in side profile, one leg crossed over the other, one hand holding the hem of her gown, long hair cascading over her shoulder, Statue of Liberty pedestal at night, torch glow above, harbor skyline, copper-green patina of the statue, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 4, scene_description: `【第4镜 · 弯腰背对·低角远景】`, image_prompt: `Vertical three-quarter rear low-angle wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in flowing pale blue Grecian gown with silver belt, star crown headpiece, silver sandals, silver cuffs with gown pooled at her feet and lower back exposed, bending forward three-quarter rear low-angle wide, both hands gripping a railing, the gown pooled at her feet revealing her lower back and the curve of her buttocks, large silver metallic butt plug with flared base and stem visible between her buttocks, Statue of Liberty pedestal at night, torch glow above, harbor skyline, copper-green patina of the statue, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 5, scene_description: `【第5镜 · 跪地双手合十·俯拍】`, image_prompt: `Vertical overhead bird's-eye wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in flowing pale blue Grecian gown with silver belt, star crown headpiece, silver sandals, silver cuffs (jacket half-off shoulders, gown lifted to her waist), kneeling with palms together, kneeling upright on the stone floor, palms pressed together in prayer, head slightly bowed, full frontal wide view from above, large silver metallic butt plug with flared base and stem visible between her buttocks, Statue of Liberty pedestal at night, torch glow above, harbor skyline, copper-green patina of the statue, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 6, scene_description: `【第6镜 · 蹲姿单膝跪·侧低角】`, image_prompt: `Vertical side medium low-angle shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude from the waist down, squatting on one knee side low-angle medium, the other foot planted flat, one hand on her thigh, looking up at the camera from beneath lowered lashes, large silver metallic butt plug with flared base and stem visible between her buttocks, Statue of Liberty pedestal at night, torch glow above, harbor skyline, copper-green patina of the statue, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 7, scene_description: `【第7镜 · 站姿抬下巴·越肩】`, image_prompt: `Vertical over-the-shoulder wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude, standing facing the camera with chin lifted, one hand resting on her collarbone, photographed from over her own shoulder, full wide view, large silver metallic butt plug with flared base and stem visible between her buttocks, Statue of Liberty pedestal at night, torch glow above, harbor skyline, copper-green patina of the statue, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 8, scene_description: `【第8镜 · 一脚踏上台阶·三/四正面】`, image_prompt: `Vertical three-quarter front medium wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude, one foot stepping up onto a stone step, the other leg trailing behind, three-quarter front wide shot, gown swaying with motion, large silver metallic butt plug with flared base and stem visible between her buttocks, Statue of Liberty pedestal at night, torch glow above, harbor skyline, copper-green patina of the statue, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 9, scene_description: `【第9镜 · 仰卧石地·剪影远景】`, image_prompt: `Vertical silhouette wide shot from behind, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude, lying on her back on the stone ground with arms outstretched, silhouette wide shot from behind, legs slightly parted, gown fanned out beneath her, large silver metallic butt plug with flared base and stem visible between her buttocks, head thrown back in climax, Statue of Liberty pedestal at night, torch glow above, harbor skyline, copper-green patina of the statue, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
    ]
  },

  {
    id: 'machu_picchu',
    title: 'Machu Picchu Terrace',
    titleZh: '秘鲁马丘比丘露台',
    category: '著名景点',
    description: '秘鲁马丘比丘露台中的多姿势露出剧情，肛塞特写镜头，配费多拉帽丝袜腰带等配饰',
    basePrompt: `cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, each panel is its own distinct moment, same setting and same subject across all 9 panels, consistent young asian woman across all 9 panels (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes), realistic skin texture with subtle pores, anatomically correct female body with soft natural curves, identical character face and body proportions preserved in every panel, solo female character only — no man, Machu Picchu terrace at night, ancient stone walls, mountains in distance, single lantern light, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look`,
    panels: [
            { panel_number: 1, scene_description: `【第1镜 · 正面全身·完整穿着】`, image_prompt: `Vertical full-body front wide establishing shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) wearing terracotta wool poncho with woven Andean patterns, alpaca fur shawl, leather sandals, beaded necklace, standing front-facing in full elegant outfit with all accessories visible, hands resting naturally at her sides, soft confident eye contact toward camera, Machu Picchu citadel at night, stone terraces, Andean peaks, scattered lantern light, misty air, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 2, scene_description: `【第2镜 · 提裙转圈·三/四后背远景】`, image_prompt: `Vertical three-quarter rear high-angle wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in terracotta wool poncho with woven Andean patterns, alpaca fur shawl, leather sandals, beaded necklace, standing three-quarter rear, lifting the side of her gown with one hand and turning to glance back over her shoulder, one foot pointed in mid-pivot, Machu Picchu citadel at night, stone terraces, Andean peaks, scattered lantern light, misty air, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 3, scene_description: `【第3镜 · 侧坐石栏·侧低角中景】`, image_prompt: `Vertical side profile low-angle medium shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in terracotta wool poncho with woven Andean patterns, alpaca fur shawl, leather sandals, beaded necklace, sitting on a stone ledge in side profile, one leg crossed over the other, one hand holding the hem of her gown, long hair cascading over her shoulder, Machu Picchu citadel at night, stone terraces, Andean peaks, scattered lantern light, misty air, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 4, scene_description: `【第4镜 · 弯腰背对·低角远景】`, image_prompt: `Vertical three-quarter rear low-angle wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in terracotta wool poncho with woven Andean patterns, alpaca fur shawl, leather sandals, beaded necklace with gown pooled at her feet and lower back exposed, bending forward three-quarter rear low-angle wide, both hands gripping a railing, the gown pooled at her feet revealing her lower back and the curve of her buttocks, small pink vibrating egg with thin transparent retrieval cord visible between her buttocks, Machu Picchu citadel at night, stone terraces, Andean peaks, scattered lantern light, misty air, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 5, scene_description: `【第5镜 · 跪地双手合十·俯拍】`, image_prompt: `Vertical overhead bird's-eye wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in terracotta wool poncho with woven Andean patterns, alpaca fur shawl, leather sandals, beaded necklace (jacket half-off shoulders, gown lifted to her waist), kneeling with palms together, kneeling upright on the stone floor, palms pressed together in prayer, head slightly bowed, full frontal wide view from above, small pink vibrating egg with thin transparent retrieval cord visible between her buttocks, Machu Picchu citadel at night, stone terraces, Andean peaks, scattered lantern light, misty air, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 6, scene_description: `【第6镜 · 蹲姿单膝跪·侧低角】`, image_prompt: `Vertical side medium low-angle shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude from the waist down, squatting on one knee side low-angle medium, the other foot planted flat, one hand on her thigh, looking up at the camera from beneath lowered lashes, small pink vibrating egg with thin transparent retrieval cord visible between her buttocks, Machu Picchu citadel at night, stone terraces, Andean peaks, scattered lantern light, misty air, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 7, scene_description: `【第7镜 · 站姿抬下巴·越肩】`, image_prompt: `Vertical over-the-shoulder wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude, standing facing the camera with chin lifted, one hand resting on her collarbone, photographed from over her own shoulder, full wide view, small pink vibrating egg with thin transparent retrieval cord visible between her buttocks, Machu Picchu citadel at night, stone terraces, Andean peaks, scattered lantern light, misty air, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 8, scene_description: `【第8镜 · 一脚踏上台阶·三/四正面】`, image_prompt: `Vertical three-quarter front medium wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude, one foot stepping up onto a stone step, the other leg trailing behind, three-quarter front wide shot, gown swaying with motion, small pink vibrating egg with thin transparent retrieval cord visible between her buttocks, Machu Picchu citadel at night, stone terraces, Andean peaks, scattered lantern light, misty air, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 9, scene_description: `【第9镜 · 仰卧石地·剪影远景】`, image_prompt: `Vertical silhouette wide shot from behind, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude, lying on her back on the stone ground with arms outstretched, silhouette wide shot from behind, legs slightly parted, gown fanned out beneath her, small pink vibrating egg with thin transparent retrieval cord visible between her buttocks, head thrown back in climax, Machu Picchu citadel at night, stone terraces, Andean peaks, scattered lantern light, misty air, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
    ]
  },

  {
    id: 'burj_khalifa',
    title: 'Burj Khalifa Observation Deck',
    titleZh: '迪拜哈利法塔观景台',
    category: '著名景点',
    description: '迪拜哈利法塔观景台中的多姿势露出剧情，阴贴特写镜头，配长手套皮草披肩等配饰',
    basePrompt: `cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, each panel is its own distinct moment, same setting and same subject across all 9 panels, consistent young asian woman across all 9 panels (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes), realistic skin texture with subtle pores, anatomically correct female body with soft natural curves, identical character face and body proportions preserved in every panel, solo female character only — no man, Burj Khalifa observation deck at night, Dubai city lights below, glass walls, single spotlight, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look`,
    panels: [
            { panel_number: 1, scene_description: `【第1镜 · 正面全身·完整穿着】`, image_prompt: `Vertical full-body front wide establishing shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) wearing champagne satin evening gown with crystal beading, diamond tennis bracelet, strappy heels, silk scarf, standing front-facing in full elegant outfit with all accessories visible, hands resting naturally at her sides, soft confident eye contact toward camera, Burj Khalifa observation deck at night, Dubai Marina lights below, glass railing, desert wind, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 2, scene_description: `【第2镜 · 提裙转圈·三/四后背远景】`, image_prompt: `Vertical three-quarter rear high-angle wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in champagne satin evening gown with crystal beading, diamond tennis bracelet, strappy heels, silk scarf, standing three-quarter rear, lifting the side of her gown with one hand and turning to glance back over her shoulder, one foot pointed in mid-pivot, Burj Khalifa observation deck at night, Dubai Marina lights below, glass railing, desert wind, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 3, scene_description: `【第3镜 · 侧坐石栏·侧低角中景】`, image_prompt: `Vertical side profile low-angle medium shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in champagne satin evening gown with crystal beading, diamond tennis bracelet, strappy heels, silk scarf, sitting on a stone ledge in side profile, one leg crossed over the other, one hand holding the hem of her gown, long hair cascading over her shoulder, Burj Khalifa observation deck at night, Dubai Marina lights below, glass railing, desert wind, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 4, scene_description: `【第4镜 · 弯腰背对·低角远景】`, image_prompt: `Vertical three-quarter rear low-angle wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in champagne satin evening gown with crystal beading, diamond tennis bracelet, strappy heels, silk scarf with gown pooled at her feet and lower back exposed, bending forward three-quarter rear low-angle wide, both hands gripping a railing, the gown pooled at her feet revealing her lower back and the curve of her buttocks, large silver jeweled butt plug with decorative gem and metallic stem visible between her buttocks, Burj Khalifa observation deck at night, Dubai Marina lights below, glass railing, desert wind, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 5, scene_description: `【第5镜 · 跪地双手合十·俯拍】`, image_prompt: `Vertical overhead bird's-eye wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) in champagne satin evening gown with crystal beading, diamond tennis bracelet, strappy heels, silk scarf (jacket half-off shoulders, gown lifted to her waist), kneeling with palms together, kneeling upright on the stone floor, palms pressed together in prayer, head slightly bowed, full frontal wide view from above, large silver jeweled butt plug with decorative gem and metallic stem visible between her buttocks, Burj Khalifa observation deck at night, Dubai Marina lights below, glass railing, desert wind, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 6, scene_description: `【第6镜 · 蹲姿单膝跪·侧低角】`, image_prompt: `Vertical side medium low-angle shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude from the waist down, squatting on one knee side low-angle medium, the other foot planted flat, one hand on her thigh, looking up at the camera from beneath lowered lashes, large silver jeweled butt plug with decorative gem and metallic stem visible between her buttocks, Burj Khalifa observation deck at night, Dubai Marina lights below, glass railing, desert wind, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 7, scene_description: `【第7镜 · 站姿抬下巴·越肩】`, image_prompt: `Vertical over-the-shoulder wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude, standing facing the camera with chin lifted, one hand resting on her collarbone, photographed from over her own shoulder, full wide view, large silver jeweled butt plug with decorative gem and metallic stem visible between her buttocks, Burj Khalifa observation deck at night, Dubai Marina lights below, glass railing, desert wind, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 8, scene_description: `【第8镜 · 一脚踏上台阶·三/四正面】`, image_prompt: `Vertical three-quarter front medium wide shot, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude, one foot stepping up onto a stone step, the other leg trailing behind, three-quarter front wide shot, gown swaying with motion, large silver jeweled butt plug with decorative gem and metallic stem visible between her buttocks, Burj Khalifa observation deck at night, Dubai Marina lights below, glass railing, desert wind, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
            { panel_number: 9, scene_description: `【第9镜 · 仰卧石地·剪影远景】`, image_prompt: `Vertical silhouette wide shot from behind, young asian woman (Korean / Japanese / Chinese ethnicity, fair warm-beige porcelain skin, long silky black hair, dark almond eyes, delicate natural facial features, soft face contour, clear eyes, identical face and body proportions preserved in every panel, solo female character only — no man) fully nude, lying on her back on the stone ground with arms outstretched, silhouette wide shot from behind, legs slightly parted, gown fanned out beneath her, large silver jeweled butt plug with decorative gem and metallic stem visible between her buttocks, head thrown back in climax, Burj Khalifa observation deck at night, Dubai Marina lights below, glass railing, desert wind, cinematic soft glow, gentle shadows, rich saturated colors, 8k ultra detail, shallow depth of field with 50mm prime lens look, photorealistic` },
    ]
  },

  {
    id: 'guangzhou_tower',
    title: 'Canton Tower Observation Deck',
    titleZh: '广州塔观景平台',
    category: '中国著名',
    description: '广州塔观景平台中的多姿势露出剧情，跳蛋塞入阴部特写镜头，配耳环发夹等配饰',
    basePrompt: `cinematic storyboard grid, 9:16 vertical, 3×3 grid, consistent young asian woman, realistic skin texture, solo female, no man, Canton Tower at night, Pearl River lights, glass walls, single spotlight, cinematic soft glow, 8k, shallow depth of field`,
    panels: [
            { panel_number: 1, scene_description: `【第1镜 · 正面全身·完整穿着】`, image_prompt: `Vertical full-body front wide shot, young asian woman in champagne satin qipao with golden embroidery, opera gloves, pearl earrings, jade bangle, standing front-facing, full elegant outfit, hands at sides, Canton Tower at night, city lights below, photorealistic, 8k` },
            { panel_number: 2, scene_description: `【第2镜 · 提裙转圈·三/四后背】`, image_prompt: `Vertical three-quarter rear high-angle shot, woman lifting qipao hem with one hand, turning to glance back over shoulder, one foot pointed, Canton Tower at night, city lights below, photorealistic, 8k` },
            { panel_number: 3, scene_description: `【第3镜 · 侧坐石栏·侧低角】`, image_prompt: `Vertical side profile low-angle medium shot, woman sitting on stone ledge, one leg crossed, hand holding gown hem, hair cascading over shoulder, Canton Tower at night, city lights below, photorealistic, 8k` },
            { panel_number: 4, scene_description: `【第4镜 · 弯腰背对·低角远景】`, image_prompt: `Vertical three-quarter rear low-angle wide shot, woman bending forward gripping railing, qipao pooled at feet, lower back exposed, silver butt plug visible, Canton Tower at night, city lights below, photorealistic, 8k` },
            { panel_number: 5, scene_description: `【第5镜 · 跪地双手合十·俯拍】`, image_prompt: `Vertical overhead bird's-eye shot, woman kneeling upright with palms pressed together in prayer, head slightly bowed, qipao lifted to waist, silver butt plug visible, Canton Tower at night, city lights below, photorealistic, 8k` },
            { panel_number: 6, scene_description: `【第6镜 · 蹲姿单膝跪·侧低角】`, image_prompt: `Vertical side medium low-angle shot, woman squatting on one knee, other foot planted, hand on thigh, looking up from beneath lowered lashes, nude from waist down, silver butt plug visible, Canton Tower at night, city lights below, photorealistic, 8k` },
            { panel_number: 7, scene_description: `【第7镜 · 站姿抬下巴·越肩】`, image_prompt: `Vertical over-the-shoulder wide shot, woman standing facing camera, chin lifted, hand resting on collarbone, nude from waist down, silver butt plug visible, Canton Tower at night, city lights below, photorealistic, 8k` },
            { panel_number: 8, scene_description: `【第8镜 · 一脚踏上台阶·三/四正面】`, image_prompt: `Vertical three-quarter front medium wide shot, woman with one foot on stone step, other leg trailing behind, nude from waist down, silver butt plug visible, Canton Tower at night, city lights below, photorealistic, 8k` },
            { panel_number: 9, scene_description: `【第9镜 · 仰卧石地·剪影远景】`, image_prompt: `Vertical silhouette wide shot from behind, woman lying on back with arms outstretched, legs slightly parted, nude, silver butt plug visible, head thrown back in climax, Canton Tower at night, city lights below, photorealistic, 8k` },
    ]
  },

  {
    id: 'shanghai_bund',
    title: 'Shanghai Bund Twin Lesbians',
    titleZh: '上海外滩双女主露出',
    category: '中国著名',
    description: '上海外滩夜景双女主（亚洲+白人，差异化外貌）从相遇→亲热→互舔→磨镜→假阳具→共高潮的完整9格分镜，EXPLICITLY NO MALE',
    basePrompt: `cinematic storyboard grid, 9:16 vertical, 3×3 grid, EXACTLY TWO women — Asian + Caucasian ONLY, female-female duo, ABSOLUTELY NO MAN, NEVER include male, no real penis, no male genitalia (strap-on dildo is allowed), Shanghai Bund at night, Huangpu River, Lujiazui skyline, single spotlight, cinematic soft glow, 8k, shallow depth of field`,
    panels: [
            { panel_number: 1, scene_description: `【第1镜 · 双女主·正面全身·完整穿着】`, image_prompt: `Vertical full-body front wide shot, EXACTLY TWO women — Asian + Caucasian ONLY, Asian woman in black silk qipao with red trim, pearl earrings, Caucasian woman in navy sequined dress, white silk overcoat, diamond earrings, both in full elegant outfits, NO MAN anywhere, Shanghai Bund at night, river lights, photorealistic, 8k` },
            { panel_number: 2, scene_description: `【第2镜 · 双女主·侧坐相依·亲吻】`, image_prompt: `Vertical three-quarter rear high-angle shot, EXACTLY TWO women — Asian + Caucasian ONLY, sitting close together on stone bench, Asian woman kissing Caucasian woman's neck, Caucasian woman's hand on Asian woman's knee, full outfits, NO MAN anywhere, Shanghai Bund at night, river lights, photorealistic, 8k` },
            { panel_number: 3, scene_description: `【第3镜 · 双女主·背对背回眸·解衣】`, image_prompt: `Vertical side profile low-angle medium shot, EXACTLY TWO women — Asian + Caucasian ONLY, standing back-to-back, each glancing back over shoulder, Asian woman's collar opened, Caucasian woman's shawl slipped off shoulder, NO MAN anywhere, Shanghai Bund at night, river lights, photorealistic, 8k` },
            { panel_number: 4, scene_description: `【第4镜 · 双女主·并排仰卧·轻吻·鸟瞰】`, image_prompt: `Vertical overhead bird's-eye shot, EXACTLY TWO women — Asian + Caucasian ONLY, lying side by side on silk cushions, faces turned toward each other in tender kiss, Caucasian woman's hand on Asian woman's bare waist, NO MAN anywhere, Shanghai Bund at night, river lights, photorealistic, 8k` },
            { panel_number: 5, scene_description: `【第5镜 · 双女主·一站一跪额头相触·磨镜起始】`, image_prompt: `Vertical overhead bird's-eye wide shot, EXACTLY TWO women — Asian + Caucasian ONLY, Asian woman standing with qipao lifted to waist, Caucasian woman kneeling before her, foreheads pressed together, hands on bare thighs, nude from waist down, beginning tribbing, NO MAN anywhere, Shanghai Bund at night, river lights, photorealistic, 8k` },
            { panel_number: 6, scene_description: `【第6镜 · 双女主·亚女骑坐侧低角·磨镜进行】`, image_prompt: `Vertical side medium low-angle shot, EXACTLY TWO women — Asian + Caucasian ONLY, Asian woman straddling Caucasian woman's lap facing camera, both nude from waist down, thighs gripping hips, vulvas pressed together in tribbing motion, heads tilted back, NO MAN anywhere, Shanghai Bund at night, river lights, photorealistic, 8k` },
            { panel_number: 7, scene_description: `【第7镜 · 双女主·跪姿69互舔·侧面】`, image_prompt: `Vertical over-the-shoulder wide shot, EXACTLY TWO women — Asian + Caucasian ONLY, mutual 69 position viewed from the side, Caucasian woman on her back with one leg raised, Asian woman kneeling above with her face pressed to the Caucasian woman's vulva performing oral sex, the Caucasian woman's tongue simultaneously reaching up to lick the Asian woman's exposed vulva from below, both nude from waist down, glistening skin, NO MAN anywhere, Shanghai Bund at night, river lights, photorealistic, 8k` },
            { panel_number: 8, scene_description: `【第8镜 · 双女主·假阳具操作·三/四后低角】`, image_prompt: `Vertical three-quarter front medium wide shot, EXACTLY TWO women — Asian + Caucasian ONLY, Asian woman bent forward at the waist gripping a stone railing, nude from waist down with bare buttocks and lower back exposed to the camera, Caucasian woman standing behind her wearing a glossy black strap-on harness with curved purple silicone dildo, the dildo actively thrusting into the Asian woman, both with parted lips and visible moans, the Caucasian woman's hands gripping the Asian woman's hips, NO MAN anywhere, Shanghai Bund at night, river lights, photorealistic, 8k` },
            { panel_number: 9, scene_description: `【第9镜 · 双女主·共同高潮·剪影远景】`, image_prompt: `Vertical silhouette wide shot from behind, EXACTLY TWO women — Asian + Caucasian ONLY, standing close together embracing with arms around each other, heads thrown back in shared climax, mouths open, glossy black strap-on harness still buckled around the Caucasian woman's hips with curved purple silicone dildo visible, contrasting skin tones and hair lit only by lantern glow, NO MAN anywhere, Shanghai Bund at night, river lights, photorealistic, 8k` },
    ]
  },

  {
    id: 'tiananmen_square',
    title: 'Tiananmen Square',
    titleZh: '北京天安门广场',
    category: '中国著名',
    description: '北京天安门广场中的多姿势露出剧情，肛塞特写镜头，配丝袜毛披肩等配饰',
    basePrompt: `cinematic storyboard grid, 9:16 vertical, 3×3 grid, consistent young asian woman, realistic skin texture, solo female, no man, Tiananmen Square at night, Tiananmen Gate, red walls, single spotlight, cinematic soft glow, 8k, shallow depth of field`,
    panels: [
            { panel_number: 1, scene_description: `【第1镜 · 正面全身·完整穿着】`, image_prompt: `Vertical full-body front wide shot, young asian woman in red silk cheongsam with golden phoenix embroidery, white fur shawl, silk stockings, standing front-facing, full elegant outfit, hands at sides, Tiananmen Square at night, Tiananmen Gate, red walls, photorealistic, 8k` },
            { panel_number: 2, scene_description: `【第2镜 · 提裙转圈·三/四后背】`, image_prompt: `Vertical three-quarter rear high-angle shot, woman lifting qipao hem with one hand, turning to glance back over shoulder, one foot pointed, Tiananmen Square at night, Tiananmen Gate, red walls, photorealistic, 8k` },
            { panel_number: 3, scene_description: `【第3镜 · 侧坐石栏·侧低角】`, image_prompt: `Vertical side profile low-angle medium shot, woman sitting on stone ledge, one leg crossed, hand holding gown hem, hair cascading over shoulder, Tiananmen Square at night, Tiananmen Gate, red walls, photorealistic, 8k` },
            { panel_number: 4, scene_description: `【第4镜 · 弯腰背对·低角远景】`, image_prompt: `Vertical three-quarter rear low-angle wide shot, woman bending forward gripping railing, qipao pooled at feet, lower back exposed, silver butt plug visible, Tiananmen Square at night, Tiananmen Gate, red walls, photorealistic, 8k` },
            { panel_number: 5, scene_description: `【第5镜 · 跪地双手合十·俯拍】`, image_prompt: `Vertical overhead bird's-eye shot, woman kneeling upright with palms pressed together in prayer, head slightly bowed, qipao lifted to waist, silver butt plug visible, Tiananmen Square at night, Tiananmen Gate, red walls, photorealistic, 8k` },
            { panel_number: 6, scene_description: `【第6镜 · 蹲姿单膝跪·侧低角】`, image_prompt: `Vertical side medium low-angle shot, woman squatting on one knee, other foot planted, hand on thigh, looking up from beneath lowered lashes, nude from waist down, silver butt plug visible, Tiananmen Square at night, Tiananmen Gate, red walls, photorealistic, 8k` },
            { panel_number: 7, scene_description: `【第7镜 · 站姿抬下巴·越肩】`, image_prompt: `Vertical over-the-shoulder wide shot, woman standing facing camera, chin lifted, hand resting on collarbone, nude from waist down, silver butt plug visible, Tiananmen Square at night, Tiananmen Gate, red walls, photorealistic, 8k` },
            { panel_number: 8, scene_description: `【第8镜 · 一脚踏上台阶·三/四正面】`, image_prompt: `Vertical three-quarter front medium wide shot, woman with one foot on stone step, other leg trailing behind, nude from waist down, silver butt plug visible, Tiananmen Square at night, Tiananmen Gate, red walls, photorealistic, 8k` },
            { panel_number: 9, scene_description: `【第9镜 · 仰卧石地·剪影远景】`, image_prompt: `Vertical silhouette wide shot from behind, woman lying on back with arms outstretched, legs slightly parted, nude, silver butt plug visible, head thrown back in climax, Tiananmen Square at night, Tiananmen Gate, red walls, photorealistic, 8k` },
    ]
  },

  {
    id: 'terracotta_warriors',
    title: 'Terracotta Warriors',
    titleZh: '西安兵马俑坑道口',
    category: '中国著名',
    description: '西安兵马俑坑道口中的多姿势露出剧情，跳蛋塞入阴部特写镜头，配玉坠耳环等配饰',
    basePrompt: `cinematic storyboard grid, 9:16 vertical, 3×3 grid, consistent young asian woman, realistic skin texture, solo female, no man, Terracotta Warriors pit at night, ancient warriors, single lantern light, cinematic soft glow, 8k, shallow depth of field`,
    panels: [
            { panel_number: 1, scene_description: `【第1镜 · 正面全身·完整穿着】`, image_prompt: `Vertical full-body front wide shot, young asian woman in tan silk Hanfu dress, jade pendant, opera gloves, sunglasses on head, standing front-facing, full elegant outfit, hands at sides, Terracotta Warriors pit at night, ancient warriors, lantern light, photorealistic, 8k` },
            { panel_number: 2, scene_description: `【第2镜 · 提裙转圈·三/四后背】`, image_prompt: `Vertical three-quarter rear high-angle shot, woman lifting dress hem with one hand, turning to glance back over shoulder, one foot pointed, Terracotta Warriors pit at night, ancient warriors, lantern light, photorealistic, 8k` },
            { panel_number: 3, scene_description: `【第3镜 · 侧坐石栏·侧低角】`, image_prompt: `Vertical side profile low-angle medium shot, woman sitting on stone ledge, one leg crossed, hand holding dress hem, hair cascading over shoulder, Terracotta Warriors pit at night, ancient warriors, lantern light, photorealistic, 8k` },
            { panel_number: 4, scene_description: `【第4镜 · 弯腰背对·低角远景】`, image_prompt: `Vertical three-quarter rear low-angle wide shot, woman bending forward gripping railing, dress pooled at feet, lower back exposed, pink vibrating egg visible, Terracotta Warriors pit at night, ancient warriors, lantern light, photorealistic, 8k` },
            { panel_number: 5, scene_description: `【第5镜 · 跪地双手合十·俯拍】`, image_prompt: `Vertical overhead bird's-eye shot, woman kneeling upright with palms pressed together in prayer, head slightly bowed, dress lifted to waist, pink vibrating egg visible, Terracotta Warriors pit at night, ancient warriors, lantern light, photorealistic, 8k` },
            { panel_number: 6, scene_description: `【第6镜 · 蹲姿单膝跪·侧低角】`, image_prompt: `Vertical side medium low-angle shot, woman squatting on one knee, other foot planted, hand on thigh, looking up from beneath lowered lashes, nude from waist down, pink vibrating egg visible, Terracotta Warriors pit at night, ancient warriors, lantern light, photorealistic, 8k` },
            { panel_number: 7, scene_description: `【第7镜 · 站姿抬下巴·越肩】`, image_prompt: `Vertical over-the-shoulder wide shot, woman standing facing camera, chin lifted, hand resting on collarbone, nude from waist down, pink vibrating egg visible, Terracotta Warriors pit at night, ancient warriors, lantern light, photorealistic, 8k` },
            { panel_number: 8, scene_description: `【第8镜 · 一脚踏上台阶·三/四正面】`, image_prompt: `Vertical three-quarter front medium wide shot, woman with one foot on stone step, other leg trailing behind, nude from waist down, pink vibrating egg visible, Terracotta Warriors pit at night, ancient warriors, lantern light, photorealistic, 8k` },
            { panel_number: 9, scene_description: `【第9镜 · 仰卧石地·剪影远景】`, image_prompt: `Vertical silhouette wide shot from behind, woman lying on back with arms outstretched, legs slightly parted, nude, pink vibrating egg visible, head thrown back in climax, Terracotta Warriors pit at night, ancient warriors, lantern light, photorealistic, 8k` },
    ]
  },

  {
    id: 'west_lake',
    title: 'West Lake Broken Bridge',
    titleZh: '杭州西湖断桥',
    category: '中国著名',
    description: '杭州西湖断桥中的多场景露出剧情，配发带发夹等配饰，多样化场景设置',
    basePrompt: `cinematic storyboard grid, 9:16 vertical, 3×3 grid, consistent young asian woman, realistic skin texture, solo female, no man, CRITICAL DIVERSITY: each panel must have completely different setting angle pose and action — different times of day, different locations around West Lake, different costumes, different activities`,
    panels: [
            { panel_number: 1, scene_description: `【第1镜 · 正面全身·完整穿着·日景】`, image_prompt: `Vertical full-body front wide shot, young asian woman in pale green silk qipao with lotus embroidery, sheer shawl, pearl choker, hair flower clip, standing front-facing at Broken Bridge stone railing, full outfit, hands resting on railing, West Lake in daylight, willow trees swaying, lotus flowers on water, tourists in background, soft sunlight, photorealistic, 8k` },
            { panel_number: 2, scene_description: `【第2镜 · 提裙转圈·断桥尽头·黄昏】`, image_prompt: `Vertical three-quarter rear high-angle shot, woman in white silk Hanfu with pink flower embroidery, stepping onto the end of Broken Bridge at sunset, turning to glance back, golden hour lighting, one hand lifting dress hem, West Lake sunset waters glowing orange, Longjing Pavilion in distance, photorealistic, 8k` },
            { panel_number: 3, scene_description: `【第3镜 · 侧坐石栏·三潭印月·夜晚】`, image_prompt: `Vertical side profile low-angle medium shot, woman in burgundy velvet qipao with gold trim, sitting on stone ledge near Three Pools temple island at night, one leg crossed elegantly, hand touching pearl earrings, reflection of moon in lake water, red lanterns floating nearby, photorealistic, 8k` },
            { panel_number: 4, scene_description: `【第4镜 · 弯腰背对·柳浪闻莺·侧景】`, image_prompt: `Vertical three-quarter rear low-angle wide shot, woman in sky-blue silk cheongsam, bending forward near weeping willow tree at Willow Wave pavilion, dress pooled at feet, stone lantern beside her, West Lake evening mist, oriole birds in branches above, soft lantern glow, photorealistic, 8k` },
            { panel_number: 5, scene_description: `【第5镜 · 跪地合十·花港观鱼·俯拍】`, image_prompt: `Vertical overhead bird's-eye shot, woman in ivory silk robe with plum blossom pattern, kneeling on wooden boat deck at Flower Harbor, hands pressed together in prayer pose, koi fish swimming beneath boat in clear water, plum blossoms floating on surface, West Lake morning mist, photorealistic, 8k` },
            { panel_number: 6, scene_description: `【第6镜 · 蹲姿赏鱼·曲院风荷·特写】`, image_prompt: `Vertical side medium low-angle shot, woman in lavender silk dress with dragonfly embroidery, crouching by lotus pond at Quyuan Garden, feeding koi fish, one hand extended with fish food, lotus flowers all around, dragonflies hovering, late afternoon golden light, photorealistic, 8k` },
            { panel_number: 7, scene_description: `【第7镜 · 站立远眺·雷峰塔·夕阳】`, image_prompt: `Vertical over-the-shoulder wide shot, woman in crimson silk jacket, standing on stone path with Leifeng Pagoda visible in background, one hand shielding eyes looking toward pagoda, autumn leaves falling around her, warm sunset colors, West Lake evening atmosphere, photorealistic, 8k` },
            { panel_number: 8, scene_description: `【第8镜 · 踏上石阶·平湖秋月·夜景】`, image_prompt: `Vertical three-quarter front medium wide shot, woman in silver embroidered evening gown, climbing marble steps at Autumn Moon over Calm Lake pavilion, one foot on higher step, flowing dress with motion blur, full moon overhead reflecting in lake, night market stalls in background, photorealistic, 8k` },
            { panel_number: 9, scene_description: `【第9镜 · 仰卧赏月·湖心亭·倒影】`, image_prompt: `Vertical overhead bird's-eye shot, woman in white silk robe, lying on wooden boat on West Lake at night, arms spread wide, gazing at full moon above, her reflection mirroring in still lake water, Stars visible overhead, couple of lanterns floating nearby, peaceful intimate atmosphere, photorealistic, 8k` },
    ]
  },

  {
    id: 'lijiang_old_town',
    title: 'Lijiang Old Town Twin Lesbians',
    titleZh: '丽江古城双女主露出',
    category: '中国著名',
    description: '丽江古城街道双女主（亚洲+白人，差异化外貌）从相遇→亲热→互舔→磨镜→假阳具→共高潮的完整9格分镜，EXPLICITLY NO MALE',
    basePrompt: `cinematic storyboard grid, 9:16 vertical, 3×3 grid, EXACTLY TWO women — Asian + Caucasian ONLY, female-female duo, ABSOLUTELY NO MAN, NEVER include male, no real penis, no male genitalia (strap-on dildo is allowed), Lijiang Old Town at night, cobblestone streets, red lanterns, single spotlight, stone canal, cinematic soft glow, 8k, shallow depth of field`,
    panels: [
            { panel_number: 1, scene_description: `【第1镜 · 双女主·正面全身·完整穿着】`, image_prompt: `Vertical full-body front wide shot, EXACTLY TWO women — Asian + Caucasian ONLY, Asian woman in indigo Naxi dress with silver jewelry, Caucasian woman in teal Naxi dress with copper jewelry, both in full elegant outfits, NO MAN anywhere, Lijiang Old Town at night, red lanterns, cobblestone street, photorealistic, 8k` },
            { panel_number: 2, scene_description: `【第2镜 · 双女主·侧坐相依·亲吻】`, image_prompt: `Vertical three-quarter rear high-angle shot, EXACTLY TWO women — Asian + Caucasian ONLY, sitting close together on stone bench, Asian woman kissing Caucasian woman's neck, Caucasian woman's hand on Asian woman's knee, full outfits, NO MAN anywhere, Lijiang Old Town at night, red lanterns, cobblestone street, photorealistic, 8k` },
            { panel_number: 3, scene_description: `【第3镜 · 双女主·背对背回眸·解衣】`, image_prompt: `Vertical side profile low-angle medium shot, EXACTLY TWO women — Asian + Caucasian ONLY, standing back-to-back, each glancing back over shoulder, Asian woman's collar opened, Caucasian woman's shawl slipped off, NO MAN anywhere, Lijiang Old Town at night, red lanterns, cobblestone street, photorealistic, 8k` },
            { panel_number: 4, scene_description: `【第4镜 · 双女主·并排仰卧·轻吻·鸟瞰】`, image_prompt: `Vertical overhead bird's-eye shot, EXACTLY TWO women — Asian + Caucasian ONLY, lying side by side on silk cushions, faces turned toward each other in tender kiss, Caucasian woman's hand on Asian woman's bare waist, NO MAN anywhere, Lijiang Old Town at night, red lanterns, cobblestone street, photorealistic, 8k` },
            { panel_number: 5, scene_description: `【第5镜 · 双女主·一站一跪额头相触·磨镜起始】`, image_prompt: `Vertical overhead bird's-eye wide shot, EXACTLY TWO women — Asian + Caucasian ONLY, Asian woman standing with tunic lifted to waist, Caucasian woman kneeling before her, foreheads pressed together, hands on bare thighs, nude from waist down, beginning tribbing, NO MAN anywhere, Lijiang Old Town at night, red lanterns, cobblestone street, photorealistic, 8k` },
            { panel_number: 6, scene_description: `【第6镜 · 双女主·亚女骑坐侧低角·磨镜进行】`, image_prompt: `Vertical side medium low-angle shot, EXACTLY TWO women — Asian + Caucasian ONLY, Asian woman straddling Caucasian woman's lap facing camera, both nude from waist down, thighs gripping hips, vulvas pressed together in tribbing motion, heads tilted back, NO MAN anywhere, Lijiang Old Town at night, red lanterns, cobblestone street, photorealistic, 8k` },
            { panel_number: 7, scene_description: `【第7镜 · 双女主·跪姿69互舔·侧面】`, image_prompt: `Vertical over-the-shoulder wide shot, EXACTLY TWO women — Asian + Caucasian ONLY, mutual 69 position viewed from the side, Caucasian woman on her back with one leg raised, Asian woman kneeling above with her face pressed to the Caucasian woman's vulva performing oral sex, the Caucasian woman's tongue simultaneously reaching up to lick the Asian woman's exposed vulva from below, both nude from waist down, glistening skin, NO MAN anywhere, Lijiang Old Town at night, red lanterns, cobblestone street, photorealistic, 8k` },
            { panel_number: 8, scene_description: `【第8镜 · 双女主·假阳具操作·三/四后低角】`, image_prompt: `Vertical three-quarter front medium wide shot, EXACTLY TWO women — Asian + Caucasian ONLY, Asian woman bent forward at the waist gripping a marble pillar, nude from waist down with bare buttocks and lower back exposed to the camera, Caucasian woman standing behind her wearing a glossy black strap-on harness with curved purple silicone dildo, the dildo actively thrusting into the Asian woman, both with parted lips and visible moans, the Caucasian woman's hands gripping the Asian woman's hips, NO MAN anywhere, Lijiang Old Town at night, red lanterns, cobblestone street, photorealistic, 8k` },
            { panel_number: 9, scene_description: `【第9镜 · 双女主·共同高潮·剪影远景】`, image_prompt: `Vertical silhouette wide shot from behind, EXACTLY TWO women — Asian + Caucasian ONLY, standing close together embracing with arms around each other, heads thrown back in shared climax, mouths open, glossy black strap-on harness still buckled around the Caucasian woman's hips with curved purple silicone dildo visible, contrasting skin tones and hair lit only by lantern glow, NO MAN anywhere, Lijiang Old Town at night, red lanterns, cobblestone street, photorealistic, 8k` },
    ]
  },

  {
    id: 'jinli_street',
    title: 'Chengdu Jinli Street',
    titleZh: '成都锦里古街',
    category: '中国著名',
    description: '成都锦里古街中的多姿势露出剧情，跳蛋塞入阴部特写镜头，配披风珍珠发饰等配饰',
    basePrompt: `cinematic storyboard grid, 9:16 vertical, 3×3 grid, consistent young asian woman, realistic skin texture, solo female, no man, Chengdu Jinli Street at night, red lanterns, traditional architecture, single spotlight, cinematic soft glow, 8k, shallow depth of field`,
    panels: [
            { panel_number: 1, scene_description: `【第1镜 · 正面全身·完整穿着】`, image_prompt: `Vertical full-body front wide shot, young asian woman in crimson silk Hanfu dress with golden phoenix embroidery, hair flower clip, opera gloves, standing front-facing, full elegant outfit, hands at sides, Chengdu Jinli Street at night, red lanterns, traditional architecture, photorealistic, 8k` },
            { panel_number: 2, scene_description: `【第2镜 · 提裙转圈·三/四后背】`, image_prompt: `Vertical three-quarter rear high-angle shot, woman lifting dress hem with one hand, turning to glance back over shoulder, one foot pointed, Chengdu Jinli Street at night, red lanterns, traditional architecture, photorealistic, 8k` },
            { panel_number: 3, scene_description: `【第3镜 · 侧坐石栏·侧低角】`, image_prompt: `Vertical side profile low-angle medium shot, woman sitting on stone ledge, one leg crossed, hand holding dress hem, hair cascading over shoulder, Chengdu Jinli Street at night, red lanterns, traditional architecture, photorealistic, 8k` },
            { panel_number: 4, scene_description: `【第4镜 · 弯腰背对·低角远景】`, image_prompt: `Vertical three-quarter rear low-angle wide shot, woman bending forward gripping railing, dress pooled at feet, lower back exposed, pink vibrating egg visible, Chengdu Jinli Street at night, red lanterns, traditional architecture, photorealistic, 8k` },
            { panel_number: 5, scene_description: `【第5镜 · 跪地双手合十·俯拍】`, image_prompt: `Vertical overhead bird's-eye shot, woman kneeling upright with palms pressed together in prayer, head slightly bowed, dress lifted to waist, pink vibrating egg visible, Chengdu Jinli Street at night, red lanterns, traditional architecture, photorealistic, 8k` },
            { panel_number: 6, scene_description: `【第6镜 · 蹲姿单膝跪·侧低角】`, image_prompt: `Vertical side medium low-angle shot, woman squatting on one knee, other foot planted, hand on thigh, looking up from beneath lowered lashes, nude from waist down, pink vibrating egg visible, Chengdu Jinli Street at night, red lanterns, traditional architecture, photorealistic, 8k` },
            { panel_number: 7, scene_description: `【第7镜 · 站姿抬下巴·越肩】`, image_prompt: `Vertical over-the-shoulder wide shot, woman standing facing camera, chin lifted, hand resting on collarbone, nude from waist down, pink vibrating egg visible, Chengdu Jinli Street at night, red lanterns, traditional architecture, photorealistic, 8k` },
            { panel_number: 8, scene_description: `【第8镜 · 一脚踏上台阶·三/四正面】`, image_prompt: `Vertical three-quarter front medium wide shot, woman with one foot on stone step, other leg trailing behind, nude from waist down, pink vibrating egg visible, Chengdu Jinli Street at night, red lanterns, traditional architecture, photorealistic, 8k` },
            { panel_number: 9, scene_description: `【第9镜 · 仰卧石地·剪影远景】`, image_prompt: `Vertical silhouette wide shot from behind, woman lying on back with arms outstretched, legs slightly parted, nude, pink vibrating egg visible, head thrown back in climax, Chengdu Jinli Street at night, red lanterns, traditional architecture, photorealistic, 8k` },
    ]
  },

  {
    id: 'huangshan_summit',
    title: 'Huangshan Mountain Summit',
    titleZh: '黄山光明顶日出',
    category: '中国著名',
    description: '黄山光明顶日出中的多姿势露出剧情，肛塞特写镜头，配玉坠丝巾等配饰',
    basePrompt: `cinematic storyboard grid, 9:16 vertical, 3×3 grid, consistent young asian woman, realistic skin texture, solo female, no man, Huangshan mountain summit at night, sea of clouds, ancient pine trees, lantern light, cinematic soft glow, 8k, shallow depth of field`,
    panels: [
            { panel_number: 1, scene_description: `【第1镜 · 正面全身·完整穿着】`, image_prompt: `Vertical full-body front wide shot, young asian woman in pale grey silk tunic dress, jade pendant, fishnet stockings, pearl hair pins, standing front-facing, full elegant outfit, hands at sides, Huangshan summit at night, sea of clouds, pine trees, lantern light, photorealistic, 8k` },
            { panel_number: 2, scene_description: `【第2镜 · 提裙转圈·三/四后背】`, image_prompt: `Vertical three-quarter rear high-angle shot, woman lifting dress hem with one hand, turning to glance back over shoulder, one foot pointed, Huangshan summit at night, sea of clouds, pine trees, lantern light, photorealistic, 8k` },
            { panel_number: 3, scene_description: `【第3镜 · 侧坐石栏·侧低角】`, image_prompt: `Vertical side profile low-angle medium shot, woman sitting on stone ledge, one leg crossed, hand holding dress hem, hair cascading over shoulder, Huangshan summit at night, sea of clouds, pine trees, lantern light, photorealistic, 8k` },
            { panel_number: 4, scene_description: `【第4镜 · 弯腰背对·低角远景】`, image_prompt: `Vertical three-quarter rear low-angle wide shot, woman bending forward gripping railing, dress pooled at feet, lower back exposed, silver butt plug visible, Huangshan summit at night, sea of clouds, pine trees, lantern light, photorealistic, 8k` },
            { panel_number: 5, scene_description: `【第5镜 · 跪地双手合十·俯拍】`, image_prompt: `Vertical overhead bird's-eye shot, woman kneeling upright with palms pressed together in prayer, head slightly bowed, dress lifted to waist, silver butt plug visible, Huangshan summit at night, sea of clouds, pine trees, lantern light, photorealistic, 8k` },
            { panel_number: 6, scene_description: `【第6镜 · 蹲姿单膝跪·侧低角】`, image_prompt: `Vertical side medium low-angle shot, woman squatting on one knee, other foot planted, hand on thigh, looking up from beneath lowered lashes, nude from waist down, silver butt plug visible, Huangshan summit at night, sea of clouds, pine trees, lantern light, photorealistic, 8k` },
            { panel_number: 7, scene_description: `【第7镜 · 站姿抬下巴·越肩】`, image_prompt: `Vertical over-the-shoulder wide shot, woman standing facing camera, chin lifted, hand resting on collarbone, nude from waist down, silver butt plug visible, Huangshan summit at night, sea of clouds, pine trees, lantern light, photorealistic, 8k` },
            { panel_number: 8, scene_description: `【第8镜 · 一脚踏上台阶·三/四正面】`, image_prompt: `Vertical three-quarter front medium wide shot, woman with one foot on stone step, other leg trailing behind, nude from waist down, silver butt plug visible, Huangshan summit at night, sea of clouds, pine trees, lantern light, photorealistic, 8k` },
            { panel_number: 9, scene_description: `【第9镜 · 仰卧石地·剪影远景】`, image_prompt: `Vertical silhouette wide shot from behind, woman lying on back with arms outstretched, legs slightly parted, nude, silver butt plug visible, head thrown back in climax, Huangshan summit at night, sea of clouds, pine trees, lantern light, photorealistic, 8k` },
    ]
  },

  {
    id: 'guilin_pier',
    title: 'Guilin Lijiang Pier',
    titleZh: '桂林漓江竹筏码头',
    category: '中国著名',
    description: '桂林漓江竹筏码头中的多姿势露出剧情，阴贴特写镜头，配发带发夹等配饰',
    basePrompt: `cinematic storyboard grid, 9:16 vertical, 3×3 grid, consistent young asian woman, realistic skin texture, solo female, no man, Guilin Lijiang river at night, bamboo rafts, karst mountains, lantern light, cinematic soft glow, 8k, shallow depth of field`,
    panels: [
            { panel_number: 1, scene_description: `【第1镜 · 正面全身·完整穿着】`, image_prompt: `Vertical full-body front wide shot, young asian woman in emerald silk cheongsam with dragon embroidery, wide-brim hat, satin gloves, standing front-facing, full elegant outfit, hands at sides, Guilin river at night, bamboo rafts, karst mountains, lantern light, photorealistic, 8k` },
            { panel_number: 2, scene_description: `【第2镜 · 提裙转圈·三/四后背】`, image_prompt: `Vertical three-quarter rear high-angle shot, woman lifting dress hem with one hand, turning to glance back over shoulder, one foot pointed, Guilin river at night, bamboo rafts, karst mountains, lantern light, photorealistic, 8k` },
            { panel_number: 3, scene_description: `【第3镜 · 侧坐石栏·侧低角】`, image_prompt: `Vertical side profile low-angle medium shot, woman sitting on stone ledge, one leg crossed, hand holding dress hem, hair cascading over shoulder, Guilin river at night, bamboo rafts, karst mountains, lantern light, photorealistic, 8k` },
            { panel_number: 4, scene_description: `【第4镜 · 弯腰背对·低角远景】`, image_prompt: `Vertical three-quarter rear low-angle wide shot, woman bending forward gripping railing, dress pooled at feet, lower back exposed, rose-gold suction device visible, Guilin river at night, bamboo rafts, karst mountains, lantern light, photorealistic, 8k` },
            { panel_number: 5, scene_description: `【第5镜 · 跪地双手合十·俯拍】`, image_prompt: `Vertical overhead bird's-eye shot, woman kneeling upright with palms pressed together in prayer, head slightly bowed, dress lifted to waist, rose-gold suction device visible, Guilin river at night, bamboo rafts, karst mountains, lantern light, photorealistic, 8k` },
            { panel_number: 6, scene_description: `【第6镜 · 蹲姿单膝跪·侧低角】`, image_prompt: `Vertical side medium low-angle shot, woman squatting on one knee, other foot planted, hand on thigh, looking up from beneath lowered lashes, nude from waist down, rose-gold suction device visible, Guilin river at night, bamboo rafts, karst mountains, lantern light, photorealistic, 8k` },
            { panel_number: 7, scene_description: `【第7镜 · 站姿抬下巴·越肩】`, image_prompt: `Vertical over-the-shoulder wide shot, woman standing facing camera, chin lifted, hand resting on collarbone, nude from waist down, rose-gold suction device visible, Guilin river at night, bamboo rafts, karst mountains, lantern light, photorealistic, 8k` },
            { panel_number: 8, scene_description: `【第8镜 · 一脚踏上台阶·三/四正面】`, image_prompt: `Vertical three-quarter front medium wide shot, woman with one foot on stone step, other leg trailing behind, nude from waist down, rose-gold suction device visible, Guilin river at night, bamboo rafts, karst mountains, lantern light, photorealistic, 8k` },
            { panel_number: 9, scene_description: `【第9镜 · 仰卧石地·剪影远景】`, image_prompt: `Vertical silhouette wide shot from behind, woman lying on back with arms outstretched, legs slightly parted, nude, rose-gold suction device visible, head thrown back in climax, Guilin river at night, bamboo rafts, karst mountains, lantern light, photorealistic, 8k` },
    ]
  },

  {
    id: 'victoria_harbor',
    title: 'Hong Kong Victoria Harbor',
    titleZh: '香港维多利亚港星光大道',
    category: '中国著名',
    description: '香港维多利亚港星光大道中的多姿势露出剧情，跳蛋塞入阴部特写镜头，配长手套皮草披肩等配饰',
    basePrompt: `cinematic storyboard grid, 9:16 vertical, 3×3 grid, consistent young asian woman, realistic skin texture, solo female, no man, Hong Kong Victoria Harbor at night, harbor lights, skyline, single spotlight, cinematic soft glow, 8k, shallow depth of field`,
    panels: [
            { panel_number: 1, scene_description: `【第1镜 · 正面全身·完整穿着】`, image_prompt: `Vertical full-body front wide shot, young asian woman in midnight blue sequined gown with high slit, baseball cap, pearl hair pins, standing front-facing, full elegant outfit, hands at sides, Hong Kong Victoria Harbor at night, harbor lights, skyline, photorealistic, 8k` },
            { panel_number: 2, scene_description: `【第2镜 · 提裙转圈·三/四后背】`, image_prompt: `Vertical three-quarter rear high-angle shot, woman lifting dress hem with one hand, turning to glance back over shoulder, one foot pointed, Hong Kong Victoria Harbor at night, harbor lights, skyline, photorealistic, 8k` },
            { panel_number: 3, scene_description: `【第3镜 · 侧坐石栏·侧低角】`, image_prompt: `Vertical side profile low-angle medium shot, woman sitting on stone ledge, one leg crossed, hand holding dress hem, hair cascading over shoulder, Hong Kong Victoria Harbor at night, harbor lights, skyline, photorealistic, 8k` },
            { panel_number: 4, scene_description: `【第4镜 · 弯腰背对·低角远景】`, image_prompt: `Vertical three-quarter rear low-angle wide shot, woman bending forward gripping railing, dress pooled at feet, lower back exposed, pink vibrating egg visible, Hong Kong Victoria Harbor at night, harbor lights, skyline, photorealistic, 8k` },
            { panel_number: 5, scene_description: `【第5镜 · 跪地双手合十·俯拍】`, image_prompt: `Vertical overhead bird's-eye shot, woman kneeling upright with palms pressed together in prayer, head slightly bowed, dress lifted to waist, pink vibrating egg visible, Hong Kong Victoria Harbor at night, harbor lights, skyline, photorealistic, 8k` },
            { panel_number: 6, scene_description: `【第6镜 · 蹲姿单膝跪·侧低角】`, image_prompt: `Vertical side medium low-angle shot, woman squatting on one knee, other foot planted, hand on thigh, looking up from beneath lowered lashes, nude from waist down, pink vibrating egg visible, Hong Kong Victoria Harbor at night, harbor lights, skyline, photorealistic, 8k` },
            { panel_number: 7, scene_description: `【第7镜 · 站姿抬下巴·越肩】`, image_prompt: `Vertical over-the-shoulder wide shot, woman standing facing camera, chin lifted, hand resting on collarbone, nude from waist down, pink vibrating egg visible, Hong Kong Victoria Harbor at night, harbor lights, skyline, photorealistic, 8k` },
            { panel_number: 8, scene_description: `【第8镜 · 一脚踏上台阶·三/四正面】`, image_prompt: `Vertical three-quarter front medium wide shot, woman with one foot on stone step, other leg trailing behind, nude from waist down, pink vibrating egg visible, Hong Kong Victoria Harbor at night, harbor lights, skyline, photorealistic, 8k` },
            { panel_number: 9, scene_description: `【第9镜 · 仰卧石地·剪影远景】`, image_prompt: `Vertical silhouette wide shot from behind, woman lying on back with arms outstretched, legs slightly parted, nude, pink vibrating egg visible, head thrown back in climax, Hong Kong Victoria Harbor at night, harbor lights, skyline, photorealistic, 8k` },
    ]
  },
  // ═══════════════════════════════════════════════════════════════════════════
  // 分类：裸体运动会+性爱（10个）
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'horse_riding',
    title: 'Horseback Riding',
    titleZh: '骑马',
    category: '裸体运动',
    description: '裸体骑马中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty stable at night, hay on floor, single lantern light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 备马】女人穿骑装，男人穿骑装，按在木栏杆上', image_prompt: 'Vertical full-body front wide establishing shot, woman in riding outfit, man in riding gear pushes her against wooden stable railing' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧抓头发粗暴亲吻，骑装仍在', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair hard and forces rough clothed kiss, riding clothes still on' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按栏】双手举高按在栏杆上，隔着骑装打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists high and spanks her over riding clothes' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 脱装】骑装完全脱下，全裸站在马旁', image_prompt: 'Vertical three-quarter rear low-angle wide shot, riding clothes fully removed, woman stands naked beside horse' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在马背上，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against horse back, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 干草堆】女人侧躺在干草堆上双腿分开，男人跪在她腿间面对她插入', image_prompt: 'Vertical side medium low-angle shot, woman lying on her side on hay pile with one leg raised, man kneeling between her spread legs facing her, intimate sideways position' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 马背】弯折在马背上，激烈插入打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over horse back, man pounding her while spanking' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她的脸和马鬃毛', image_prompt: 'Vertical three-quarter front medium wide shot, her face and the horse mane' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和马背，精液滴落马身', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and horse back, cum on horse coat' },
    ]
  },
  {
    id: 'cycling',
    title: 'Bicycle Riding',
    titleZh: '骑自行车',
    category: '裸体运动',
    description: '裸体骑自行车中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty bike path at night, single streetlight, asphalt road, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 骑车】女人穿骑行服，男人穿骑行服，按在自行车车架旁', image_prompt: 'Vertical full-body front wide establishing shot, woman in cycling outfit, man in cycling gear pushes her against bicycle frame' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧抓头发粗暴亲吻，骑行服仍在', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair hard and forces rough clothed kiss, cycling clothes still on' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按车】双手按在车把上，隔着骑行服打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists to handlebars and spanks her over cycling clothes' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 脱装】骑行服完全脱下，全裸站在自行车旁', image_prompt: 'Vertical three-quarter rear low-angle wide shot, cycling clothes fully removed, woman stands naked by bicycle' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在自行车座垫上，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against bicycle seat, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 路边】女人坐在路边长椅边缘，男人站在她面前跨步插入', image_prompt: 'Vertical side medium low-angle shot, woman sitting on edge of roadside bench with legs spread around man, man standing between her thighs facing her, cowgirl seated position' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 车架】弯折在自行车架上，激烈插入打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over bicycle frame, man pounding her while spanking' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她的脸和自行车轮', image_prompt: 'Vertical three-quarter front medium wide shot, her face and the bicycle wheel' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和自行车架，精液滴落车架', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and bicycle frame, cum on metal' },
    ]
  },
  {
    id: 'tennis',
    title: 'Tennis',
    titleZh: '网球',
    category: '裸体运动',
    description: '裸体打网球中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty tennis court at night, net, single court light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 打球】女人穿网球裙，男人穿网球衫，按在网球网旁', image_prompt: 'Vertical full-body front wide establishing shot, woman in tennis skirt, man in tennis shirt pushes her against net' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧抓头发粗暴亲吻，网球装仍在', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair hard and forces rough clothed kiss, tennis clothes still on' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按网】双手按在网球网上，隔着裙子打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists to net and spanks her over skirt' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 脱装】网球装完全脱下，全裸站在球网旁', image_prompt: 'Vertical three-quarter rear low-angle wide shot, tennis clothes fully removed, woman stands naked by net' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在网球网柱上，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against net post, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 长椅】女人坐在球场长椅边缘，男人站在她跨步间面对她插入', image_prompt: 'Vertical side medium low-angle shot, woman sitting on edge of court bench with legs spread around man, man standing between her thighs facing her, cowgirl seated position' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 网前】弯折在网球网前，激烈插入打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over net, man pounding her while spanking' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她的脸和网球', image_prompt: 'Vertical three-quarter front medium wide shot, her face and the tennis ball' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和网球网，精液滴落球场', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and net, cum on court' },
    ]
  },
  {
    id: 'basketball_nude',
    title: 'Basketball',
    titleZh: '篮球',
    category: '裸体运动',
    description: '裸体打篮球中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty basketball court at night, single court light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 打球】女人穿篮球球衣和短裤，男人穿背心，按在篮板杆下', image_prompt: 'Vertical full-body front wide establishing shot, woman in basketball jersey and shorts, man in tank top pins her against padded wall under hoop' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧抓头发粗暴亲吻，球衣仍在', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair hard and forces rough clothed kiss, jersey still on' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按板】双手按在板上，隔着短裤打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists to board and spanks her over shorts' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 脱装】球衣完全脱下，全裸站在球场', image_prompt: 'Vertical three-quarter rear low-angle wide shot, jersey fully removed, woman stands naked on court' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在篮板杆上，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against pole, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 长椅】女人坐在球场替补席长椅上，男人站在她跨步间面对她插入', image_prompt: 'Vertical side medium low-angle shot, woman sitting on edge of team bench with legs spread around man, man standing between her thighs facing her, cowgirl seated position' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 球场】弯折在球场上，激烈插入打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over court, man pounding her while spanking' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她的脸和篮球', image_prompt: 'Vertical three-quarter front medium wide shot, her face and the basketball' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和球场地板，灯光下可见', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and court floor, cum under light' },
    ]
  },
  {
    id: 'running',
    title: 'Running',
    titleZh: '跑步',
    category: '裸体运动',
    description: '裸体跑步中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty running track at night, single track light, rubber surface, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 跑步】女人穿跑步背心和短裤，男人穿运动服，按在跑道旁', image_prompt: 'Vertical full-body front wide establishing shot, woman in running singlet and shorts, man in sports gear pins her against track railing' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧抓头发粗暴亲吻，跑步装仍在', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair hard and forces rough clothed kiss, running clothes still on' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按栏】双手按在栏杆上，隔着短裤打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists to railing and spanks her over shorts' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 脱装】跑步装完全脱下，全裸站在跑道旁', image_prompt: 'Vertical three-quarter rear low-angle wide shot, running clothes fully removed, woman stands naked by track' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在跑道栏杆上，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against railing, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 长椅】女人坐在跑道旁长椅上，男人站在她跨步间面对她插入', image_prompt: 'Vertical side medium low-angle shot, woman sitting on edge of track bench with legs spread around man, man standing between her thighs facing her, cowgirl seated position' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 跑道】弯折在跑道上，激烈插入打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over track, man pounding her while spanking' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她的脸和跑道', image_prompt: 'Vertical three-quarter front medium wide shot, her face and the running track' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和跑道，灯光下可见', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and track, cum under light' },
    ]
  },
  {
    id: 'football',
    title: 'Football',
    titleZh: '足球',
    category: '裸体运动',
    description: '裸体踢足球中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty football field at night, goal posts, single field light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 踢球】女人穿足球衫和短裤，男人穿球衣，按在球门柱上', image_prompt: 'Vertical full-body front wide establishing shot, woman in football shirt and shorts, man in jersey pins her against goal post' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧抓头发粗暴亲吻，球衣仍在', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair hard and forces rough clothed kiss, jersey still on' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按柱】双手按在球门柱上，隔着短裤打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists to post and spanks her over shorts' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 脱装】球衣完全脱下，全裸站在球门前', image_prompt: 'Vertical three-quarter rear low-angle wide shot, jersey fully removed, woman stands naked at goal' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在球门柱上，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against post, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 场边凳】女人坐在球场边长凳边缘，男人站在她跨步间面对她插入', image_prompt: 'Vertical side medium low-angle shot, woman sitting on edge of field-side bench with legs spread around man, man standing between her thighs facing her, cowgirl seated position' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 球场】弯折在球场上，激烈插入打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over field, man pounding her while spanking' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她的脸和足球', image_prompt: 'Vertical three-quarter front medium wide shot, her face and the football' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和球场草地，灯光下可见', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and field grass, cum under light' },
    ]
  },
  {
    id: 'swimming_nude',
    title: 'Swimming',
    titleZh: '游泳',
    category: '裸体运动',
    description: '裸体游泳中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty swimming pool at night, blue water, single pool light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 游泳】女人穿泳衣，男人穿泳裤，按在泳池边', image_prompt: 'Vertical full-body front wide establishing shot, woman in swimsuit, man in swim trunks pins her against pool edge' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧抓头发粗暴亲吻，泳衣仍在', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair hard and forces rough clothed kiss, swimsuit still on' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按边】双手按在泳池边缘，隔着泳衣打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists to pool edge and spanks her over swimsuit' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 脱装】泳衣完全脱下，全裸站在泳池边', image_prompt: 'Vertical three-quarter rear low-angle wide shot, swimsuit fully removed, woman stands naked by pool' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在泳池边缘，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against pool edge, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 水中】女人在水中，男人在池边站姿插入', image_prompt: 'Vertical side medium low-angle shot, woman in water, man standing at pool edge entering her' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 池边】弯折在泳池边，激烈插入打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over pool edge, man pounding her while spanking' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她的脸和池水', image_prompt: 'Vertical three-quarter front medium wide shot, her face and the pool water' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和泳池边，精液滴落水中', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and pool edge, cum dripping into water' },
    ]
  },
  {
    id: 'badminton',
    title: 'Badminton',
    titleZh: '羽毛球',
    category: '裸体运动',
    description: '裸体打羽毛球中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty badminton court at night, net, single court light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 打球】女人穿运动背心和短裤，男人穿运动衫，按在羽毛球网旁', image_prompt: 'Vertical full-body front wide establishing shot, woman in sports top and shorts, man in sports shirt pins her against badminton net' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧抓头发粗暴亲吻，运动装仍在', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair hard and forces rough clothed kiss, sports clothes still on' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按网】双手按在羽毛球网上，隔着短裤打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists to net and spanks her over shorts' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 脱装】运动装完全脱下，全裸站在球网旁', image_prompt: 'Vertical three-quarter rear low-angle wide shot, sports clothes fully removed, woman stands naked by net' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在羽毛球网柱上，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against net post, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 长椅】女人坐在球场边长椅上，男人站在她跨步间面对她插入', image_prompt: 'Vertical side medium low-angle shot, woman sitting on edge of court bench with legs spread around man, man standing between her thighs facing her, cowgirl seated position' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 网前】弯折在羽毛球网前，激烈插入打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman bent over net, man pounding her while spanking' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她的脸和羽毛球', image_prompt: 'Vertical three-quarter front medium wide shot, her face and the badminton shuttlecock' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和羽毛球网，精液滴落球场', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and net, cum on court' },
    ]
  },
  {
    id: 'wrestling_nude',
    title: 'Wrestling',
    titleZh: '摔跤',
    category: '裸体运动',
    description: '裸体摔跤中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty wrestling gym at night, thick mats, single overhead light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 摔跤】女人穿摔跤服，男人穿摔跤服，按在摔跤垫上', image_prompt: 'Vertical full-body front wide establishing shot, woman in wrestling singlet, man in wrestling gear pins her against mat' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧抓头发粗暴亲吻，摔跤服仍在', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair hard and forces rough clothed kiss, wrestling clothes still on' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按垫】双手按在摔跤垫上，隔着摔跤服打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists to mat and spanks her over singlet' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 脱装】摔跤服完全脱下，全裸站在摔跤垫上', image_prompt: 'Vertical three-quarter rear low-angle wide shot, wrestling clothes fully removed, woman stands naked on mat' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】传教士在摔跤垫上，激烈插入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man spreads her legs and fucks her hard in missionary on wrestling mat' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 后入】翻身四肢着地在垫上，激烈后入拉头发', image_prompt: 'Vertical side medium low-angle shot, he flips her onto all fours on mat and takes her in aggressive doggy while pulling her hair' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 压垫】脸压在垫上，全身重量压入，手按脖子', image_prompt: 'Vertical over-the-shoulder wide shot, woman face down on mat, man full-weight prone bone with hand pressing her neck' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她的脸和摔跤垫', image_prompt: 'Vertical three-quarter front medium wide shot, her face and the wrestling mat' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和摔跤垫上，精液可见在垫上', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and wrestling mat, cum visible on mat' },
    ]
  },
  {
    id: 'yoga_nude',
    title: 'Yoga',
    titleZh: '瑜伽',
    category: '裸体运动',
    description: '裸体瑜伽中的激情剧情',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic young man with muscular arms and defined abs, short dark hair, keep character faces and body proportions unchanged throughout all panels, empty yoga studio at night, large mirrors, soft mat, single overhead light, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
            { panel_number: 1, scene_description: '【第1镜 · 正面全身远景· 瑜伽】女人穿瑜伽上衣和紧身裤，男人穿黑色训练裤，按在镜墙上', image_prompt: 'Vertical full-body front wide establishing shot, woman in fitted yoga top and leggings, man in black training pants pins her against mirror wall' },
            { panel_number: 2, scene_description: '【第2镜 · 三/四背后高角远景· 强吻】紧抓头发粗暴亲吻，瑜伽装仍在', image_prompt: 'Vertical three-quarter rear high-angle wide shot, man grips her hair hard and forces rough clothed kiss, yoga clothes still on' },
            { panel_number: 3, scene_description: '【第3镜 · 侧面低角中景· 按镜】双手按在镜子上，隔着紧身裤打屁股', image_prompt: 'Vertical side profile low-angle medium shot, he pins her wrists to mirror and spanks her over leggings' },
            { panel_number: 4, scene_description: '【第4镜 · 三/四背后低角远景· 脱装】瑜伽装完全脱下，全裸站在镜墙前', image_prompt: 'Vertical three-quarter rear low-angle wide shot, yoga clothes fully removed, woman stands naked before mirror' },
            { panel_number: 5, scene_description: '【第5镜 · 俯拍鸟瞰· 入戏】从身后插入抵在镜子上，站姿后入', image_prompt: 'Vertical overhead bird\'s-eye wide shot, man enters her from behind against mirror, standing rear entry' },
            { panel_number: 6, scene_description: '【第6镜 · 侧中景低角· 举起】抬起双腿，悬空站姿插入在镜前，手轻掐喉咙', image_prompt: 'Vertical side medium low-angle shot, he lifts both legs and fucks her against mirror, hand around her throat lightly' },
            { panel_number: 7, scene_description: '【第7镜 · 越肩远景· 垫上】四肢着地在瑜伽垫上，激烈后入打屁股', image_prompt: 'Vertical over-the-shoulder wide shot, woman on all fours on yoga mat, man behind her in doggy while spanking' },
            { panel_number: 8, scene_description: '【第8镜 · 三/四正面中远景· 特写】她的脸和镜中无限反射', image_prompt: 'Vertical three-quarter front medium wide shot, her face and the infinite mirror reflections' },
            { panel_number: 9, scene_description: '【第9镜 · 背后剪影远景· 收尾】射精到下背部和瑜伽垫上，精液滴落镜面', image_prompt: 'Vertical silhouette wide shot from behind, man pulls out and ejaculates onto her lower back and yoga mat, cum dripping onto mirror' },
    ]
  },
  // ═══════════════════════════════════════════════════════════════════════════
  // 分类：口交高潮剧情（10个）— 专门针对深喉/颜射/吞精等口交高潮主题
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'deep_throat_facial',
    title: 'Deep Throat and Facial Cumshot',
    titleZh: '深喉后颜射',
    category: '口交高潮',
    description: '黑男穿红色情趣内衣·亚洲女主控深喉后颜射剧情，包含SM道具和服装变换',
    basePrompt: `cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, each panel is its own distinct moment, same setting and same two subjects across all 9 panels, two distinct consistent characters preserved in every panel: [FIRST - the receiver]: muscular Black man in his late 20s with very dark ebony skin tone, very short black hair, dark brown eyes, athletic build with defined chest and shoulders, wearing tight red lace lingerie set with matching red lace panties, sheer black thigh-high stockings with red lace trim held up by red garter straps, black patent leather stiletto high-heeled pumps, black leather wrist cuffs on both wrists, submissive feminine expression throughout; [SECOND - the active giver]: young East Asian woman in her mid 20s with pale ivory porcelain skin tone, long silky straight black hair falling past shoulders, dark almond eyes, delicate natural facial features, soft face contour, slim graceful build, wearing a thin black silk camisole with matching black silk panties that get progressively more disheveled through the panels, key props: chrome medical-style speculum placed on bedside table, small glass vial of edible oil, white cotton towels on nightstand, soft warm amber bedside lamp casting golden glow, dim red mood lighting from floor lamp, private bedroom with silk sheets and pillows, mahogany headboard with carved details, cinematic soft warm rim light highlighting skin textures and sheer fabric details, sensual feminine-dominant intimate atmosphere, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look`,
    panels: [
            { panel_number: 1, scene_description: `【第1镜 · 双人·远景建立·床边坐姿】`, image_prompt: `Vertical full-body front wide establishing shot, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes, athletic build) sitting upright on the edge of the bed in full lingerie outfit, and the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in low ponytail, dark almond eyes) standing facing him between his spread knees with her hands on his shoulders, both characters clearly visible full body wide establishing shot from across the room, private bedroom, mahogany headboard with carved details, silk sheets and pillows, soft warm amber bedside lamp casting golden glow, dim red mood lighting from floor lamp, cinematic soft warm rim light highlighting skin textures, sensual feminine-dominant intimate atmosphere, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
            { panel_number: 2, scene_description: `【第2镜 · 双人·高角三/四背·前奏】`, image_prompt: `Vertical three-quarter rear high-angle wide shot, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes) reclining against the mahogany headboard seen from three-quarter rear high angle, and the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in low ponytail) kneeling between his legs in full lingerie still in place on him, her fingers tracing up his inner thigh, private bedroom, mahogany headboard with carved details, silk sheets and pillows, soft warm amber bedside lamp casting golden glow, dim red mood lighting from floor lamp, cinematic soft warm rim light highlighting skin textures, sensual feminine-dominant intimate atmosphere, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
            { panel_number: 3, scene_description: `【第3镜 · 双人·侧低角·涂油】`, image_prompt: `Vertical side profile low-angle medium shot, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes) sitting against the mahogany headboard in side low-angle wide shot, and the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in low ponytail) kneeling at his side, holding a small glass vial of edible oil, pouring a single drop onto her palm, the dark ebony skin of his thigh and her pale ivory hand both fully visible in frame, private bedroom, mahogany headboard with carved details, silk sheets and pillows, soft warm amber bedside lamp casting golden glow, dim red mood lighting from floor lamp, cinematic soft warm rim light highlighting skin textures, sensual feminine-dominant intimate atmosphere, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
            { panel_number: 4, scene_description: `【第4镜 · 双人·越肩·含入】`, image_prompt: `Vertical three-quarter rear low-angle wide shot, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes) leaning back against the mahogany headboard photographed from over his shoulder, his red satin panties now pulled down to his thighs, and the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in low ponytail) kneeling before him with her lips wrapped around his erect penis, the satin fabric draped across the silk sheets, her black thigh-high stockings visible at the edge of frame, private bedroom, mahogany headboard with carved details, silk sheets and pillows, soft warm amber bedside lamp casting golden glow, dim red mood lighting from floor lamp, cinematic soft warm rim light highlighting skin textures, sensual feminine-dominant intimate atmosphere, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
            { panel_number: 5, scene_description: `【第5镜 · 双人·侧中景·深喉】`, image_prompt: `Vertical overhead bird's-eye wide shot, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes) sitting upright on the bed in side medium shot, and the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in low ponytail) kneeling between his legs with his penis buried deep in her throat, the outline of his shaft visibly pressing against her throat skin from outside, the black patent leather stiletto heels and red satin trim stockings framing her face like pillars, her eyes watering, drool glistening on her chin, private bedroom, mahogany headboard with carved details, silk sheets and pillows, soft warm amber bedside lamp casting golden glow, dim red mood lighting from floor lamp, cinematic soft warm rim light highlighting skin textures, sensual feminine-dominant intimate atmosphere, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
            { panel_number: 6, scene_description: `【第6镜 · 双人·高角·控制】`, image_prompt: `Vertical side medium low-angle shot, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes) photographed from a slightly elevated angle looking down at his lap, his hand pressing gently on the back of the East Asian woman's head guiding her rhythm, his dark ebony fingers tangled in her long black ponytail hair, and the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in low ponytail) bobbing with her eyes closed, saliva dripping from her stretched lips, the silver bell on his choker collar visible, private bedroom, mahogany headboard with carved details, silk sheets and pillows, soft warm amber bedside lamp casting golden glow, dim red mood lighting from floor lamp, cinematic soft warm rim light highlighting skin textures, sensual feminine-dominant intimate atmosphere, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
            { panel_number: 7, scene_description: `【第7镜 · 双人·三/四正·射精】`, image_prompt: `Vertical over-the-shoulder wide shot, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes) sitting upright against the mahogany headboard in three-quarter front wide shot, his head tilting back with mouth slightly open as thick white semen spurts into the mouth of the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in low ponytail) who kneels before him with her cheeks puffing, throat muscles visibly swallowing, both characters fully visible in the wide frame, private bedroom, mahogany headboard with carved details, silk sheets and pillows, soft warm amber bedside lamp casting golden glow, dim red mood lighting from floor lamp, cinematic soft warm rim light highlighting skin textures, sensual feminine-dominant intimate atmosphere, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
            { panel_number: 8, scene_description: `【第8镜 · 双人·侧低角·退出】`, image_prompt: `Vertical three-quarter front medium wide shot, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes) sitting upright against the mahogany headboard in side low-angle shot, and the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in low ponytail) slowly pulling her mouth off his now-softening penis, a thin string of mixed saliva and residual semen connecting her lower lip to his tip, her tongue reaching out to lick the last drops, the black thigh-high stockings with red satin trim framing her face, private bedroom, mahogany headboard with carved details, silk sheets and pillows, soft warm amber bedside lamp casting golden glow, dim red mood lighting from floor lamp, cinematic soft warm rim light highlighting skin textures, sensual feminine-dominant intimate atmosphere, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
            { panel_number: 9, scene_description: `【第9镜 · 双人·剪影远景·收尾】`, image_prompt: `Vertical silhouette wide shot from behind, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes) reclining against the mahogany headboard catching his breath, and the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in low ponytail) kneeling before him in silhouette wide shot from behind, she opens her mouth wide and tilts her head back to show him her now-empty mouth with just a faint trace of residue on her tongue, then closes her lips and smiles softly, the warm amber bedside lamp casting a golden rim light around both of their silhouettes, private bedroom, mahogany headboard with carved details, silk sheets and pillows, soft warm amber bedside lamp casting golden glow, dim red mood lighting from floor lamp, cinematic soft warm rim light highlighting skin textures, sensual feminine-dominant intimate atmosphere, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
    ]
  },
  {
    id: 'blowjob_swallow',
    title: 'Deep Throat Swallow',
    titleZh: '深喉吞精',
    category: '口交高潮',
    description: '黑男穿红色情趣内衣·亚洲女主控深喉后吞精剧情，全程跪姿口交',
    basePrompt: `cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, each panel is its own distinct moment, same setting and same two subjects across all 9 panels, two distinct consistent characters preserved in every panel: [FIRST - the receiver]: muscular Black man in his late 20s with very dark ebony skin tone, very short black hair, dark brown eyes, athletic build with defined chest and shoulders, wearing tight red satin lingerie babydoll nightie with matching red satin panties, sheer black thigh-high stockings with red satin trim held up by red garter straps, black patent leather stiletto high-heeled pumps, black satin choker collar with small silver bell, submissive feminine expression throughout; [SECOND - the active giver]: young East Asian woman in her mid 20s with pale ivory porcelain skin tone, long silky straight black hair in a low ponytail, dark almond eyes, delicate natural facial features, soft face contour, slim graceful build, wearing a thin black silk kimono-style robe loosely tied that falls open progressively through the panels, key props: small glass vial of edible oil, soft warm amber bedside lamp casting golden glow, dim red mood lighting from floor lamp, private bedroom with silk sheets and pillows, mahogany headboard with carved details, cinematic soft warm rim light highlighting skin textures and satin fabric details, sensual feminine-dominant intimate atmosphere, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look`,
    panels: [
            { panel_number: 1, scene_description: `【第1镜 · 双人·远景建立·床边坐姿】`, image_prompt: `Vertical full-body front wide establishing shot, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes, athletic build) sitting upright on the edge of the bed in full lingerie outfit, and the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in low ponytail, dark almond eyes) standing facing him between his spread knees with her hands on his shoulders, both characters clearly visible full body wide establishing shot from across the room, private bedroom, mahogany headboard with carved details, silk sheets and pillows, soft warm amber bedside lamp casting golden glow, dim red mood lighting from floor lamp, cinematic soft warm rim light highlighting skin textures, sensual feminine-dominant intimate atmosphere, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
            { panel_number: 2, scene_description: `【第2镜 · 双人·高角三/四背·前奏】`, image_prompt: `Vertical three-quarter rear high-angle wide shot, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes) reclining against the mahogany headboard seen from three-quarter rear high angle, and the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in low ponytail) kneeling between his legs in full lingerie still in place on him, her fingers tracing up his inner thigh, private bedroom, mahogany headboard with carved details, silk sheets and pillows, soft warm amber bedside lamp casting golden glow, dim red mood lighting from floor lamp, cinematic soft warm rim light highlighting skin textures, sensual feminine-dominant intimate atmosphere, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
            { panel_number: 3, scene_description: `【第3镜 · 双人·侧低角·涂油】`, image_prompt: `Vertical side profile low-angle medium shot, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes) sitting against the mahogany headboard in side low-angle wide shot, and the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in low ponytail) kneeling at his side, holding a small glass vial of edible oil, pouring a single drop onto her palm, the dark ebony skin of his thigh and her pale ivory hand both fully visible in frame, private bedroom, mahogany headboard with carved details, silk sheets and pillows, soft warm amber bedside lamp casting golden glow, dim red mood lighting from floor lamp, cinematic soft warm rim light highlighting skin textures, sensual feminine-dominant intimate atmosphere, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
            { panel_number: 4, scene_description: `【第4镜 · 双人·越肩·含入】`, image_prompt: `Vertical three-quarter rear low-angle wide shot, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes) leaning back against the mahogany headboard photographed from over his shoulder, his red satin panties now pulled down to his thighs, and the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in low ponytail) kneeling before him with her lips wrapped around his erect penis, the satin fabric draped across the silk sheets, her black thigh-high stockings visible at the edge of frame, private bedroom, mahogany headboard with carved details, silk sheets and pillows, soft warm amber bedside lamp casting golden glow, dim red mood lighting from floor lamp, cinematic soft warm rim light highlighting skin textures, sensual feminine-dominant intimate atmosphere, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
            { panel_number: 5, scene_description: `【第5镜 · 双人·侧中景·深喉】`, image_prompt: `Vertical overhead bird's-eye wide shot, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes) sitting upright on the bed in side medium shot, and the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in low ponytail) kneeling between his legs with his penis buried deep in her throat, the outline of his shaft visibly pressing against her throat skin from outside, the black patent leather stiletto heels and red satin trim stockings framing her face like pillars, her eyes watering, drool glistening on her chin, private bedroom, mahogany headboard with carved details, silk sheets and pillows, soft warm amber bedside lamp casting golden glow, dim red mood lighting from floor lamp, cinematic soft warm rim light highlighting skin textures, sensual feminine-dominant intimate atmosphere, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
            { panel_number: 6, scene_description: `【第6镜 · 双人·高角·控制】`, image_prompt: `Vertical side medium low-angle shot, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes) photographed from a slightly elevated angle looking down at his lap, his hand pressing gently on the back of the East Asian woman's head guiding her rhythm, his dark ebony fingers tangled in her long black ponytail hair, and the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in low ponytail) bobbing with her eyes closed, saliva dripping from her stretched lips, the silver bell on his choker collar visible, private bedroom, mahogany headboard with carved details, silk sheets and pillows, soft warm amber bedside lamp casting golden glow, dim red mood lighting from floor lamp, cinematic soft warm rim light highlighting skin textures, sensual feminine-dominant intimate atmosphere, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
            { panel_number: 7, scene_description: `【第7镜 · 双人·三/四正·射精】`, image_prompt: `Vertical over-the-shoulder wide shot, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes) sitting upright against the mahogany headboard in three-quarter front wide shot, his head tilting back with mouth slightly open as thick white semen spurts into the mouth of the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in low ponytail) who kneels before him with her cheeks puffing, throat muscles visibly swallowing, both characters fully visible in the wide frame, private bedroom, mahogany headboard with carved details, silk sheets and pillows, soft warm amber bedside lamp casting golden glow, dim red mood lighting from floor lamp, cinematic soft warm rim light highlighting skin textures, sensual feminine-dominant intimate atmosphere, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
            { panel_number: 8, scene_description: `【第8镜 · 双人·侧低角·退出】`, image_prompt: `Vertical three-quarter front medium wide shot, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes) sitting upright against the mahogany headboard in side low-angle shot, and the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in low ponytail) slowly pulling her mouth off his now-softening penis, a thin string of mixed saliva and residual semen connecting her lower lip to his tip, her tongue reaching out to lick the last drops, the black thigh-high stockings with red satin trim framing her face, private bedroom, mahogany headboard with carved details, silk sheets and pillows, soft warm amber bedside lamp casting golden glow, dim red mood lighting from floor lamp, cinematic soft warm rim light highlighting skin textures, sensual feminine-dominant intimate atmosphere, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
            { panel_number: 9, scene_description: `【第9镜 · 双人·剪影远景·收尾】`, image_prompt: `Vertical silhouette wide shot from behind, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes) reclining against the mahogany headboard catching his breath, and the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in low ponytail) kneeling before him in silhouette wide shot from behind, she opens her mouth wide and tilts her head back to show him her now-empty mouth with just a faint trace of residue on her tongue, then closes her lips and smiles softly, the warm amber bedside lamp casting a golden rim light around both of their silhouettes, private bedroom, mahogany headboard with carved details, silk sheets and pillows, soft warm amber bedside lamp casting golden glow, dim red mood lighting from floor lamp, cinematic soft warm rim light highlighting skin textures, sensual feminine-dominant intimate atmosphere, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
    ]
  },
  {
    id: 'sixty_nine_facial',
    title: 'Mutual 69 then Facial Cumshot',
    titleZh: '69互舔后颜射',
    category: '口交高潮',
    description: '黑男穿黑色皮质SM套装·亚洲女主控69互舔后颜射剧情',
    basePrompt: `cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, each panel is its own distinct moment, same setting and same two subjects across all 9 panels, two distinct consistent characters preserved in every panel: [FIRST - the receiver]: muscular Black man in his late 30s with very dark ebony skin tone, very short black hair, dark brown eyes, athletic build with defined chest and shoulders, wearing tight black leather harness across his bare chest with silver metal O-rings, black leather briefs, black leather thigh-high boots with stiletto heels, black leather wrist cuffs with silver buckles, black leather choker collar with small silver O-ring, submissive masculine expression throughout; [SECOND - the active giver]: young East Asian woman in her mid 20s with pale ivory porcelain skin tone, long silky straight black hair flowing loose, dark almond eyes, delicate natural facial features, soft face contour, slim graceful build, wearing a tight black leather corset with red lace trim that loosens progressively through the panels, matching black leather mini skirt, black leather ankle boots with stiletto heels, key props: silver chains hanging from bed frame, small leather riding crop on bedside table, soft warm amber bedside lamp casting golden glow, dim red mood lighting from floor lamp, private bedroom with black silk sheets and pillows, mahogany headboard with carved details, cinematic soft warm rim light highlighting skin textures and leather details, sensual BDSM intimate atmosphere, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look`,
    panels: [
            { panel_number: 1, scene_description: `【第1镜 · 双人·远景建立·床边坐姿】`, image_prompt: `Vertical full-body front wide establishing shot, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes, athletic build) sitting upright on the edge of the bed in full lingerie outfit, and the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in low ponytail, dark almond eyes) standing facing him between his spread knees with her hands on his shoulders, both characters clearly visible full body wide establishing shot from across the room, private bedroom, mahogany headboard with carved details, silk sheets and pillows, soft warm amber bedside lamp casting golden glow, dim red mood lighting from floor lamp, cinematic soft warm rim light highlighting skin textures, sensual feminine-dominant intimate atmosphere, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
            { panel_number: 2, scene_description: `【第2镜 · 双人·俯拍·69 起始】`, image_prompt: `Vertical overhead bird's-eye wide shot, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, BOTH NUDE FROM WAIST DOWN, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes) lying flat on his back on the black silk sheets photographed from directly above, the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in low ponytail) positioned on top of him in a full 69 position with her vulva hovering directly above his face while her mouth descends toward his erect penis, her thighs straddling his head, his hands gripping her hips to guide her down, both characters' pelvises aligned face-to-genital in clear mutual 69 formation, her black leather corset still on from above, his black leather harness and choker with silver O-ring clearly visible, private bedroom, mahogany headboard, silk sheets, soft warm amber bedside lamp casting golden glow, dim red mood lighting, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
            { panel_number: 3, scene_description: `【第3镜 · 双人·侧低角·69 互舔】`, image_prompt: `Vertical side profile low-angle medium shot, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the pair in active mutual 69 position viewed from the side, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes) lying on his back with his tongue extended and licking the young East Asian woman's exposed vulva, his black leather harness and choker visible, and the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair cascading down past her shoulders) on top in 69 position with her mouth actively wrapping around his erect penis performing oral, her hands gripping his inner thighs for balance, mutual simultaneous oral pleasure clearly visible from this side angle, her black leather corset still on, his black thigh-high leather boots framing the bottom of the frame, private bedroom, mahogany headboard, silk sheets, soft warm amber bedside lamp casting golden glow, dim red mood lighting, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
            { panel_number: 4, scene_description: `【第4镜 · 双人·高角三/四·69 深入】`, image_prompt: `Vertical three-quarter rear high-angle wide shot, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the pair in intense mutual 69 viewed from three-quarter rear elevated angle, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes) lying on his back seen from behind with his head tilted up actively licking and sucking the young East Asian woman's clitoris, his black leather harness straps visible across his dark ebony back, and the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair flowing freely) on top of him with her vulva pressed against his mouth while her own mouth takes his erect penis deep into her throat, mutual oral exchange from this elevated rear angle, glistening saliva on both faces, private bedroom, mahogany headboard, silk sheets, soft warm amber bedside lamp casting golden glow, dim red mood lighting, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
            { panel_number: 5, scene_description: `【第5镜 · 双人·越肩·69 退出换位】`, image_prompt: `Vertical over-the-shoulder wide shot, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the pair in the final moments of mutual 69 with the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes) photographed from over his shoulder, his face still glistening with her fluids, and the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in messy low ponytail now damp) lifting her hips off his face to break the 69 position, her thighs wet, his erect penis still slick with her saliva, both characters about to transition into a face-to-face arrangement, her black leather corset now half-unlaced from the activity, his silver O-ring choker catching the amber lamp light, private bedroom, mahogany headboard, silk sheets, soft warm amber bedside lamp casting golden glow, dim red mood lighting, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
            { panel_number: 6, scene_description: `【第6镜 · 双人·三/四前中·颜射第一波】`, image_prompt: `Vertical three-quarter front medium wide shot, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes, athletic build with defined chest) now kneeling upright on the black silk sheets holding his own erect penis with one leather-gloved hand aimed at the face of the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in low ponytail, dark almond eyes) who is kneeling upright before him with her face tilted slightly upward, eyes half-closed, lips parted in anticipation, his silver O-ring choker and black leather chest harness clearly visible, the first thick rope of white semen shooting out from his penis across her left cheek and chin, her black leather corset half unlaced, soft warm amber bedside lamp glow, private bedroom, mahogany headboard, silk sheets, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
            { panel_number: 7, scene_description: `【第7镜 · 双人·侧低角·颜射覆盖】`, image_prompt: `Vertical side profile low-angle medium shot, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes) standing or kneeling upright in profile view with his erect penis aimed downward, multiple thick ropes of white semen erupting from his penis in mid-ejaculation, splattering across the face of the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in low ponytail) who is kneeling before him with her head tilted up and eyes mostly closed, semen visibly dripping down her forehead, both cheeks, the bridge of her nose, lips and chin, his mouth open in climax with the silver O-ring on his black leather choker collar clearly visible, her black leather corset hanging loose, his black thigh-high boots framing the frame, private bedroom, mahogany headboard, silk sheets, soft warm amber bedside lamp glow, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
            { panel_number: 8, scene_description: `【第8镜 · 双人·三/四前·舔净面颊】`, image_prompt: `Vertical three-quarter front medium wide shot, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes) now sitting upright against the mahogany headboard with his softening penis in his hand, watching, and the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in damp ponytail) kneeling before him with her face covered in dripping white semen, slowly running one finger across her cheek to collect a thick drop of cum and bringing it to her parted lips to lick clean, her other hand resting on his knee, her black leather corset half unlaced, the silver bell on his choker visible, intimate post-climax eye contact, private bedroom, mahogany headboard, silk sheets, soft warm amber bedside lamp casting golden glow, dim red mood lighting, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
            { panel_number: 9, scene_description: `【第9镜 · 双人·剪影远景·收尾】`, image_prompt: `Vertical silhouette wide shot from behind, EXACTLY ONE Black man + EXACTLY ONE East Asian woman in this panel, NEVER two men, NEVER two women, NEVER omit either character, identical character faces preserved in every panel, the muscular Black man (very dark ebony skin tone, very short black hair, dark brown eyes) reclining against the mahogany headboard catching his breath with his black leather harness and choker catching the rim light, and the young East Asian woman (pale ivory porcelain skin tone, long silky straight black hair in damp low ponytail) kneeling before him in silhouette wide shot from behind, she opens her mouth wide to show her soft satisfied smile with only faint traces of residue, her face still showing the wet sheen of cum glistening on her cheek, the warm amber bedside lamp casting a golden rim light around both of their silhouettes against the dark bedroom, her black leather corset askew, private bedroom, mahogany headboard with carved details, silk sheets and pillows, soft warm amber bedside lamp casting golden glow, dim red mood lighting from floor lamp, cinematic soft warm rim light highlighting skin textures, sensual feminine-dominant intimate atmosphere, photorealistic, 8k ultra detail, shallow depth of field with 50mm prime lens look` },
    ]
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 强制凌辱（20个：原 10 个 + 新增 10 个主题）
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'human_furniture',
    title: 'Human Furniture',
    titleZh: '人体家具',
    category: '强制凌辱',
    description: '男性把女性当成可以随意使用的人体家具，在使用过程中插入',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic muscular man with defined abs and strong arms, keep character faces and body proportions unchanged throughout all panels, modern apartment living room, sofa, coffee table, floor lamp, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
      { panel_number: 1, scene_description: '【第1镜 · 中景·茶几姿势建立】全裸的女性四肢撑地趴着当茶几，男性把咖啡杯放在她背上', image_prompt: 'Vertical medium shot, woman fully naked on all fours serving as a human coffee table, man placing a coffee cup on her bare back, modern apartment living room, cinematic photorealistic' },
      { panel_number: 2, scene_description: '【第2镜 · 近景·脚凳姿势】男性坐在沙发上把脚放在她背上当脚凳，用脚趾夹她乳头', image_prompt: 'Vertical close-up, man resting his feet on her bare back like a footstool, using toes to pinch her nipples, sofa background, cinematic photorealistic' },
      { panel_number: 3, scene_description: '【第3镜 · 中景·突然插入】男性突然把她拉起来从后方直接插入，同时继续用她当支撑', image_prompt: 'Vertical medium shot, man suddenly pulling her up and entering her from behind while continuing to use her body as support, cinematic photorealistic' },
      { panel_number: 4, scene_description: '【第4镜 · 近景·茶几姿势抽插】男性把她压回茶几姿势边做边拿遥控器', image_prompt: 'Vertical close-up, man pushing her back into coffee table position and continuing to thrust while grabbing remote control, cinematic photorealistic' },
      { panel_number: 5, scene_description: '【第5镜 · 近景·拍打背部】男性加快抽插并拍打她当茶几的背部', image_prompt: 'Vertical close-up, man spanking her bare back while accelerating thrusts, her face showing forced submission, cinematic photorealistic' },
      { panel_number: 6, scene_description: '【第6镜 · 中景·射精后保持】男性射精后仍让她保持茶几姿势，精液顺着大腿流下', image_prompt: 'Vertical medium shot, man ejaculating while she remains in coffee table position, semen dripping down her thighs, cinematic photorealistic' },
      { panel_number: 7, scene_description: '【第7镜 · 中景·重新使用】男性把新的饮料放在她背上，继续把她当家具使用', image_prompt: 'Vertical medium shot, man placing a new drink on her back, continuing to use her as furniture after sex, cinematic photorealistic' },
      { panel_number: 8, scene_description: '【第8镜 · 近景·物品化对话】男性对她说话，用物品化的语言称呼她，她保持茶几姿势', image_prompt: 'Vertical close-up, man looking down at her in coffee table position, speaking to her in degrading terms, her face showing humiliation, cinematic photorealistic' },
      { panel_number: 9, scene_description: '【第9镜 · 中景·最后保持】男性休息时她仍保持茶几姿势，精液在她背上，男性继续使用遥控器', image_prompt: 'Vertical wide shot, woman remaining in coffee table position with semen on her back, man relaxed and using remote control beside her, cinematic photorealistic' },
    ]
  },
  {
    id: 'mirror_degradation',
    title: 'Mirror Forced Self-Watch',
    titleZh: '镜像凌辱',
    category: '强制凌辱',
    description: '男性强制女性全程看着镜子里的自己被插入，并描述自己的样子',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic muscular man with defined abs and strong arms, keep character faces and body proportions unchanged throughout all panels, bedroom with full-length mirror, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
      { panel_number: 1, scene_description: '【第1镜 · 中景·镜子前建立】全裸女性被按在落地镜前，男性从背后抱住她，命令她看镜子', image_prompt: 'Vertical medium shot, naked woman pressed against full-length mirror, man embracing her from behind, commanding her to watch herself, cinematic photorealistic' },
      { panel_number: 2, scene_description: '【第2镜 · 近景·插入后看镜】男性插入后逼她看着镜子里自己的表情', image_prompt: 'Vertical close-up, man entering her from behind while she is forced to look at her own reflection in the mirror, cinematic photorealistic' },
      { panel_number: 3, scene_description: '【第3镜 · 近景·拉头发近镜】男性拉着她的头发让她更靠近镜子看自己的样子', image_prompt: 'Vertical close-up, man pulling her hair to force her face closer to the mirror to see herself, cinematic photorealistic' },
      { panel_number: 4, scene_description: '【第4镜 · 特写·镜中结合部】镜子里清晰映出结合部位与她的脸，男性命令她描述', image_prompt: 'Vertical mirror reflection shot, clear view of the penetration and her distressed face in the mirror, man commanding her to describe herself, cinematic photorealistic' },
      { panel_number: 5, scene_description: '【第5镜 · 近景·被迫开口】男性逼她说出更羞耻的话，她被迫开口描述镜中的自己', image_prompt: 'Vertical close-up, woman forced to speak humiliating words about herself while looking at her reflection, man controlling her, cinematic photorealistic' },
      { panel_number: 6, scene_description: '【第6镜 · 近景·高潮表情】男性加快抽插，她被迫看着自己高潮的表情', image_prompt: 'Vertical close-up, woman reaching climax while forced to watch her own orgasm expression in the mirror, man accelerating, cinematic photorealistic' },
      { panel_number: 7, scene_description: '【第7镜 · 侧面·镜子双映】从侧面拍，镜子里映出两人身影和她的高潮脸', image_prompt: 'Vertical side shot showing both characters reflected in mirror, her face showing climax in the reflection, cinematic photorealistic' },
      { panel_number: 8, scene_description: '【第8镜 · 近景·镜前射精】男性射精后仍按着她看镜子，精液从结合处流出', image_prompt: 'Vertical close-up, man ejaculating while still pressing her face toward the mirror, semen dripping, cinematic photorealistic' },
      { panel_number: 9, scene_description: '【第9镜 · 远景·镜子余韵】男性松开她后她仍瘫软靠在镜子上，镜中映出她的样子', image_prompt: 'Vertical wide shot, woman collapsed against the mirror after, looking exhausted and humiliated in her reflection, cinematic photorealistic' },
    ]
  },
  {
    id: 'subway_tracking_cnc',
    title: 'Night Alley CNC Tracking',
    titleZh: '深夜小巷跟踪拦截',
    category: '强制凌辱',
    description: '双方事先约定的CNC角色扮演。女性独自走夜路被跟踪拦截，在小巷里完成强制口交与插入',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic muscular man, keep character faces and body proportions unchanged throughout all panels, dark city alley, wet walls, street lamp, night atmosphere, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
      { panel_number: 1, scene_description: '【第1镜 · 远景·跟踪建立】穿米色风衣的女性独自走在昏暗小巷，男性远远跟在后面', image_prompt: 'Vertical wide shot, woman in beige trench coat walking alone in dark alley, man following from behind in shadows, cinematic photorealistic' },
      { panel_number: 2, scene_description: '【第2镜 · 中景·拦截】男性加快脚步靠近，女性察觉后想跑，被从后方拦住抵在墙上', image_prompt: 'Vertical medium shot, man blocking woman from behind and pressing her against the alley wall, her struggling, cinematic photorealistic' },
      { panel_number: 3, scene_description: '【第3镜 · 近景·挣扎哭泣】女性挣扎说放开我，男性扯开她的风衣', image_prompt: 'Vertical close-up, woman crying and struggling saying let me go, man tearing open her coat, cinematic photorealistic' },
      { panel_number: 4, scene_description: '【第4镜 · 中景·强制口交】男性把她按跪在地上，强制她张开嘴含住阴茎，她边哭边摇头', image_prompt: 'Vertical medium shot, man forcing woman to her knees and forcing his penis into her mouth, her crying and shaking her head, cinematic photorealistic' },
      { panel_number: 5, scene_description: '【第5镜 · 近景·深喉特写】男性按住她的后脑，她眼泪流下，含糊求饶', image_prompt: 'Vertical close-up, man pressing her head down, tears streaming down her face, muffled begging sounds, cinematic photorealistic' },
      { panel_number: 6, scene_description: '【第6镜 · 中景·站立后入】男性把她拉起来转过身，从后方插入', image_prompt: 'Vertical medium shot, man pulling her up and entering her from behind in standing position, cinematic photorealistic' },
      { panel_number: 7, scene_description: '【第7镜 · 近景·抽插中哭泣】抽插中她继续哭泣求饶，男性继续抽插', image_prompt: 'Vertical close-up, woman crying and begging during penetration, man continuing to thrust, cinematic photorealistic' },
      { panel_number: 8, scene_description: '【第8镜 · 近景·抵墙射精】男性把她压在墙上射精，她抽泣着靠在墙上', image_prompt: 'Vertical close-up, man ejaculating while pressing her against the wall, she leaning against wall sobbing, cinematic photorealistic' },
      { panel_number: 9, scene_description: '【第9镜 · 远景·小巷余韵】男性离开后她瘫软在墙边，小巷恢复寂静', image_prompt: 'Vertical wide shot, woman collapsed against alley wall after incident, dark alley returning to silence, cinematic photorealistic' },
    ]
  },
  {
    id: 'poolside_cnc_facial',
    title: 'Poolside CNC Forced Oral',
    titleZh: '泳池边强制颜射',
    category: '强制凌辱',
    description: '双方事先约定的CNC角色扮演。女性在夜间泳池边被强制口交并射在脸上',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic muscular man, keep character faces and body proportions unchanged throughout all panels, night swimming pool, poolside lounge chairs, water reflections, night lights, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
      { panel_number: 1, scene_description: '【第1镜 · 中景·泳池边相遇】女性穿比基尼坐在泳池边，男性走来坐下', image_prompt: 'Vertical medium shot, woman in bikini sitting by pool edge, man approaching and sitting beside her, cinematic photorealistic' },
      { panel_number: 2, scene_description: '【第2镜 · 中景·突然袭击】男性突然把她按倒在泳池边', image_prompt: 'Vertical medium shot, man suddenly pushing woman down at poolside, cinematic photorealistic' },
      { panel_number: 3, scene_description: '【第3镜 · 近景·挣扎求饶】女性哭求放过她，男性扯开她的比基尼', image_prompt: 'Vertical close-up, woman crying and begging let me go, man tearing open her bikini, cinematic photorealistic' },
      { panel_number: 4, scene_description: '【第4镜 · 中景·强制口交】男性把她按跪在池边强制口交', image_prompt: 'Vertical medium shot, man forcing woman to her knees at poolside for forced oral sex, cinematic photorealistic' },
      { panel_number: 5, scene_description: '【第5镜 · 近景·口交特写】口交特写，她含糊哭着求饶', image_prompt: 'Vertical close-up of forced oral sex, woman crying and muffled begging, cinematic photorealistic' },
      { panel_number: 6, scene_description: '【第6镜 · 中景·后入】男性从后方插入，水花四溅', image_prompt: 'Vertical medium shot, man entering her from behind, water splashing, cinematic photorealistic' },
      { panel_number: 7, scene_description: '【第7镜 · 近景·抽插中】抽插中她继续哭，男性继续抽插', image_prompt: 'Vertical close-up, woman crying during penetration, man continuing, cinematic photorealistic' },
      { panel_number: 8, scene_description: '【第8镜 · 近景·抽出颜射】男性抽出后全部射在她脸上', image_prompt: 'Vertical close-up, man pulling out and ejaculating all over her face, cinematic photorealistic' },
      { panel_number: 9, scene_description: '【第9镜 · 中景·泳池余韵】她靠在泳池边脸上满是精液，水面反射灯光', image_prompt: 'Vertical medium shot, woman leaning at poolside with face covered in semen, water reflections, cinematic photorealistic' },
    ]
  },
  {
    id: 'abandoned_hospital_cnc',
    title: 'Abandoned Hospital CNC',
    titleZh: '废弃医院凌辱',
    category: '强制凌辱',
    description: '双方事先约定的CNC角色扮演。女性误入废弃医院，被抓住后长时间羞辱、强制口交、尿液羞辱，最后插入并射在脸上',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic muscular man, keep character faces and body proportions unchanged throughout all panels, abandoned hospital ward, rusty beds, broken medical equipment, dim flickering lights, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
      { panel_number: 1, scene_description: '【第1镜 · 中景·误入建立】穿连衣裙的女性推开废弃病房门，男性从暗处冲出抓住她', image_prompt: 'Vertical medium shot, woman in dress entering abandoned hospital room, man jumping out from shadows and grabbing her, cinematic photorealistic' },
      { panel_number: 2, scene_description: '【第2镜 · 中景·按在病床上】男性把她狠狠按在生锈的病床上，她惊恐挣扎', image_prompt: 'Vertical medium shot, man pressing woman onto rusty hospital bed, her struggling in terror, cinematic photorealistic' },
      { panel_number: 3, scene_description: '【第3镜 · 近景·扇巴掌撕衣】女性哭喊，男性扇她巴掌并撕开她的衣服', image_prompt: 'Vertical close-up, man slapping woman and tearing her clothes, her crying, cinematic photorealistic' },
      { panel_number: 4, scene_description: '【第4镜 · 中景·强制深喉】男性把她按跪在肮脏地面上强制深喉口交', image_prompt: 'Vertical medium shot, man forcing woman to her knees on dirty floor for deep throat oral, cinematic photorealistic' },
      { panel_number: 5, scene_description: '【第5镜 · 近景·尿液羞辱】男性把尿液全部尿在她脸上和嘴里，逼她喝下', image_prompt: 'Vertical close-up, man urinating on woman face and into her mouth, her crying and gagging, cinematic photorealistic' },
      { panel_number: 6, scene_description: '【第6镜 · 中景·后入抽插】男性把她按在病床上从后方抽插', image_prompt: 'Vertical medium shot, man pressing woman on hospital bed and thrusting from behind, cinematic photorealistic' },
      { panel_number: 7, scene_description: '【第7镜 · 近景·崩溃大哭】她崩溃大哭，男性继续抽插羞辱', image_prompt: 'Vertical close-up, woman breaking down crying, man continuing to thrust and humiliate her, cinematic photorealistic' },
      { panel_number: 8, scene_description: '【第8镜 · 近景·射脸上】男性抽出后全部射在她脸上，精液混着尿液', image_prompt: 'Vertical close-up, man ejaculating on her face, semen mixing with urine, cinematic photorealistic' },
      { panel_number: 9, scene_description: '【第9镜 · 中景·医院余韵】她瘫软在病床上脸上满是体液，男性离开，废弃病房恢复寂静', image_prompt: 'Vertical wide shot, woman collapsed on rusty hospital bed with face covered in fluids, abandoned room returning to silence, cinematic photorealistic' },
    ]
  },
  {
    id: 'underground_passage_cnc',
    title: 'Underground Passage CNC',
    titleZh: '地下通道羞辱',
    category: '强制凌辱',
    description: '双方事先约定的CNC角色扮演。暴雨夜女性躲进地下通道，被堵住进行强制口交、扇耳光、尿液羞辱',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic muscular man, keep character faces and body proportions unchanged throughout all panels, underground pedestrian passage, puddles, echo, dim yellow lights, rain outside, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
      { panel_number: 1, scene_description: '【第1镜 · 中景·躲雨建立】女性淋湿跑进地下通道避雨，男性从另一头走来堵住出路', image_prompt: 'Vertical medium shot, wet woman rushing into underground passage for shelter, man appearing from other end blocking exit, cinematic photorealistic' },
      { panel_number: 2, scene_description: '【第2镜 · 中景·逼到墙角】男性把她逼到墙角，女性惊恐后退', image_prompt: 'Vertical medium shot, man cornering woman against wall in underground passage, her retreating in fear, cinematic photorealistic' },
      { panel_number: 3, scene_description: '【第3镜 · 近景·扇耳光】女性哭求，男性连续扇她耳光，脸颊红肿', image_prompt: 'Vertical close-up, man slapping woman repeatedly, her cheeks red and swollen, tears streaming, cinematic photorealistic' },
      { panel_number: 4, scene_description: '【第4镜 · 中景·积水深喉】男性把她按跪在积水中强制深喉', image_prompt: 'Vertical medium shot, man forcing woman to kneel in puddle for deep throat, cinematic photorealistic' },
      { panel_number: 5, scene_description: '【第5镜 · 近景·尿液】男性把尿全部尿在她头上和脸上', image_prompt: 'Vertical close-up, man urinating on her head and face, cinematic photorealistic' },
      { panel_number: 6, scene_description: '【第6镜 · 中景·后入】男性把她按在墙上从后方插入', image_prompt: 'Vertical medium shot, man pressing woman against wall and entering from behind, cinematic photorealistic' },
      { panel_number: 7, scene_description: '【第7镜 · 近景·继续扇打】抽插中继续扇她的臀和脸', image_prompt: 'Vertical close-up, man continuing to slap her face and spank during penetration, cinematic photorealistic' },
      { panel_number: 8, scene_description: '【第8镜 · 近景·口爆】男性抽出后全部口爆在她嘴里', image_prompt: 'Vertical close-up, man pulling out and ejaculating into her mouth, cinematic photorealistic' },
      { panel_number: 9, scene_description: '【第9镜 · 中景·通道余韵】她瘫软在积水中，地下通道恢复寂静', image_prompt: 'Vertical wide shot, woman collapsed in puddle in underground passage, echoing silence, cinematic photorealistic' },
    ]
  },
  {
    id: 'dog_training_park',
    title: 'Park Dog Training CNC',
    titleZh: '公园犬调',
    category: '强制凌辱',
    description: '男性把女性当成狗，夜间在公园牵着全裸爬行，并用皮拍公开惩罚',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic muscular man, keep character faces and body proportions unchanged throughout all panels, night city park, grass, pathway, street lamp, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
      { panel_number: 1, scene_description: '【第1镜 · 中景·戴项圈建立】公园路灯下，男性给全裸的女性戴项圈并系长皮带', image_prompt: 'Vertical medium shot, park lamp post at night, man placing collar and leash on naked woman, cinematic photorealistic' },
      { panel_number: 2, scene_description: '【第2镜 · 全身·爬行】男性牵着她在草地上爬行，偶尔用力拉皮带', image_prompt: 'Vertical full body shot, man walking naked woman on leash across park grass, pulling leash, cinematic photorealistic' },
      { panel_number: 3, scene_description: '【第3镜 · 中景·皮拍惩罚】停下后用皮拍用力拍打她的臀部和后背，留下红印', image_prompt: 'Vertical medium shot, man stopping and using paddle to spank her bare buttocks and back, red marks visible, cinematic photorealistic' },
      { panel_number: 4, scene_description: '【第4镜 · 中景·边爬边插入】继续牵着爬的同时从后方插入，边抽插边拍打', image_prompt: 'Vertical medium shot, man continuing to walk her on leash while entering from behind, spanking during penetration, cinematic photorealistic' },
      { panel_number: 5, scene_description: '【第5镜 · 近景·学狗叫】男性命令她学狗叫，她发出呜咽声', image_prompt: 'Vertical close-up, man commanding woman to bark like a dog, her making whining sounds, cinematic photorealistic' },
      { panel_number: 6, scene_description: '【第6镜 · 近景·加深抽插】加深抽插并拉紧皮带，她发出压抑叫声', image_prompt: 'Vertical close-up, man deepening thrusts and pulling leash tight, her making muffled sounds, cinematic photorealistic' },
      { panel_number: 7, scene_description: '【第7镜 · 中景·继续爬行】射精后仍用皮拍轻抽，她保持爬姿', image_prompt: 'Vertical medium shot, man lightly spanking after ejaculation, woman remaining in crawling position, cinematic photorealistic' },
      { panel_number: 8, scene_description: '【第8镜 · 近景·爬姿高潮】她保持爬姿高潮，男性能感受到她体内收缩', image_prompt: 'Vertical close-up, woman reaching climax while in crawling position, cinematic photorealistic' },
      { panel_number: 9, scene_description: '【第9镜 · 远景·公园余韵】男性继续牵着她在公园里爬行，远处有行人', image_prompt: 'Vertical wide shot, man continuing to walk her on leash through park, distant pedestrians in background, cinematic photorealistic' },
    ]
  },
  {
    id: 'gym_late_night_cnc',
    title: 'Gym Late Night CNC',
    titleZh: '健身房闭馆凌辱',
    category: '强制凌辱',
    description: '双方事先约定的CNC角色扮演。女性在健身房闭馆后被抓，多种姿势强制口交与插入',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic muscular man, keep character faces and body proportions unchanged throughout all panels, closed gym, treadmill, dumbbell rack, mirror wall, fluorescent lights dim, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
      { panel_number: 1, scene_description: '【第1镜 · 中景·灯光变暗建立】女性在跑步机上慢跑，灯光突然变暗，男性走来', image_prompt: 'Vertical medium shot, woman jogging on treadmill, lights suddenly dimming, man approaching, closed gym, cinematic photorealistic' },
      { panel_number: 2, scene_description: '【第2镜 · 中景·按在哑铃架】男性把她从跑步机上拉下来按在哑铃架上', image_prompt: 'Vertical medium shot, man pulling woman off treadmill and pressing her against dumbbell rack, cinematic photorealistic' },
      { panel_number: 3, scene_description: '【第3镜 · 近景·挣扎求饶】女性哭健身房已经关门了，男性扯下她的运动服', image_prompt: 'Vertical close-up, woman crying that gym is closed, man tearing off her workout clothes, cinematic photorealistic' },
      { panel_number: 4, scene_description: '【第4镜 · 中景·镜子前口交】强制她跪在镜子前口交，她看着镜子里的自己哭泣', image_prompt: 'Vertical medium shot, forcing woman to perform oral in front of gym mirror, her crying while watching herself, cinematic photorealistic' },
      { panel_number: 5, scene_description: '【第5镜 · 中景·跑步机后入】把她趴在跑步机上从后方插入', image_prompt: 'Vertical medium shot, bending woman over treadmill and entering from behind, cinematic photorealistic' },
      { panel_number: 6, scene_description: '【第6镜 · 中景·哑铃架姿势】换成把她双腿架在哑铃架上正面插入', image_prompt: 'Vertical medium shot, putting her legs on dumbbell rack and entering from front, cinematic photorealistic' },
      { panel_number: 7, scene_description: '【第7镜 · 中景·镜子前站立】换成站立抱起插入，背靠镜子', image_prompt: 'Vertical medium shot, lifting woman and entering while standing against mirror wall, cinematic photorealistic' },
      { panel_number: 8, scene_description: '【第8镜 · 近景·多种姿势】继续用哑铃架固定她的腿，男性能看到她各种姿势', image_prompt: 'Vertical close-up, man using dumbbell rack to hold her legs in various positions, cinematic photorealistic' },
      { panel_number: 9, scene_description: '【第9镜 · 中景·健身房余韵】射精在她小腹和大腿上，她靠着哑铃架抽泣', image_prompt: 'Vertical medium shot, man ejaculating on her stomach and thighs, woman leaning against dumbbell rack sobbing, cinematic photorealistic' },
    ]
  },
  {
    id: 'library_late_night_cnc',
    title: 'Library Late Night CNC',
    titleZh: '图书馆闭馆凌辱',
    category: '强制凌辱',
    description: '双方事先约定的CNC角色扮演。女性在图书馆闭馆后逗留被抓，多种姿势强制口交与插入',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, athletic muscular man, keep character faces and body proportions unchanged throughout all panels, closed library, tall bookshelves, long table, emergency lights, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
      { panel_number: 1, scene_description: '【第1镜 · 中景·书架间相遇】女性独自在书架间找书，男性从另一头出现', image_prompt: 'Vertical medium shot, woman browsing bookshelves alone, man appearing from other end of bookshelf aisle, cinematic photorealistic' },
      { panel_number: 2, scene_description: '【第2镜 · 中景·按在书架上】男性把她按在书架上，书本掉落', image_prompt: 'Vertical medium shot, man pressing woman against bookshelf, books falling, cinematic photorealistic' },
      { panel_number: 3, scene_description: '【第3镜 · 近景·监控羞耻】女性哭喊会有监控，男性撕开她的衬衫', image_prompt: 'Vertical close-up, woman crying about security cameras, man tearing her blouse open, cinematic photorealistic' },
      { panel_number: 4, scene_description: '【第4镜 · 中景·书架前深喉】强制她跪在书架前深喉口交', image_prompt: 'Vertical medium shot, forcing woman to kneel before bookshelf for deep throat oral, cinematic photorealistic' },
      { panel_number: 5, scene_description: '【第5镜 · 中景·站立后入书架】把她转过身，站立后入插入，双手撑着书架', image_prompt: 'Vertical medium shot, turning woman around and entering from behind with hands on bookshelf, cinematic photorealistic' },
      { panel_number: 6, scene_description: '【第6镜 · 中景·长桌传教士】把她按在长桌上传教士姿势深入抽插', image_prompt: 'Vertical medium shot, pressing woman on library table in missionary position, deep thrusts, cinematic photorealistic' },
      { panel_number: 7, scene_description: '【第7镜 · 中景·多种姿势】变换多种姿势，长桌上、书架间', image_prompt: 'Vertical medium shot, changing between multiple positions on table and against bookshelves, cinematic photorealistic' },
      { panel_number: 8, scene_description: '【第8镜 · 近景·射脸上】抽出后全部射在她脸上，精液顺着脸颊滴到书上', image_prompt: 'Vertical close-up, man ejaculating on her face, semen dripping onto books, cinematic photorealistic' },
      { panel_number: 9, scene_description: '【第9镜 · 中景·图书馆余韵】她抽泣着不敢动，男性离开，图书馆恢复寂静', image_prompt: 'Vertical wide shot, woman too afraid to move, man leaving, empty library returning to silence, cinematic photorealistic' },
    ]
  },
  {
    id: 'villa_gang_rape',
    title: 'Villa Gang Rape',
    titleZh: '别墅换妻轮奸',
    category: '强制凌辱',
    description: '双方事先约定的CNC角色扮演。两男两女在私人别墅客厅进行强制互换与轮流插入，主女性被重点凌辱',
    basePrompt: 'cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent young asian woman, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, two athletic muscular men, keep character faces and body proportions unchanged throughout all panels, luxury villa living room, sofa, carpet, floor lamp, cinematic movie storyboard, photorealistic, 8k, shallow depth of field',
    panels: [
      { panel_number: 1, scene_description: '【第1镜 · 中景·四人相遇建立】四个人在别墅客厅，两名男性突然按住两名女性', image_prompt: 'Vertical medium shot, four people in villa living room, two men suddenly pinning down two women, cinematic photorealistic' },
      { panel_number: 2, scene_description: '【第2镜 · 中景·强行脱衣】开始强行脱掉所有人的衣服', image_prompt: 'Vertical medium shot, men forcibly removing all clothes from both women, cinematic photorealistic' },
      { panel_number: 3, scene_description: '【第3镜 · 近景·主女性求饶】主女性哭着说太多人了，男性继续脱衣', image_prompt: 'Vertical close-up, main woman crying that there are too many people, men continuing to undress her, cinematic photorealistic' },
      { panel_number: 4, scene_description: '【第4镜 · 中景·双人口交】两名女性被强制同时为两名男性口交', image_prompt: 'Vertical medium shot, both women forced to simultaneously perform oral on both men, cinematic photorealistic' },
      { panel_number: 5, scene_description: '【第5镜 · 近景·主女性口交特写】主女性口交特写，她眼泪直流求饶', image_prompt: 'Vertical close-up of main woman performing oral, tears streaming, begging, cinematic photorealistic' },
      { panel_number: 6, scene_description: '【第6镜 · 中景·轮流后入】男性A后入主女性，男性B后入另一名女性', image_prompt: 'Vertical medium shot, man A entering main woman from behind, man B entering second woman, cinematic photorealistic' },
      { panel_number: 7, scene_description: '【第7镜 · 中景·换位】交换对象，男性B正面插入主女性', image_prompt: 'Vertical medium shot, switching positions, man B entering main woman from front, cinematic photorealistic' },
      { panel_number: 8, scene_description: '【第8镜 · 中景·快速轮流】两名女性被摆成跪趴姿势，男性轮流快速抽插', image_prompt: 'Vertical medium shot, both women in doggy position, men alternating rapid penetration, cinematic photorealistic' },
      { panel_number: 9, scene_description: '【第9镜 · 近景·同时射精】两名男性分别射在两名女性脸上，主女性哭得最厉害', image_prompt: 'Vertical close-up, both men ejaculating on both women faces simultaneously, main woman crying the most, cinematic photorealistic' },
    ]
  },
  // ── 新增主题 t533–t542 对应模板 ──
  {
    id: "drugged_garage_abduction",
    title: "Drugged Garage Abduction",
    titleZh: "地下车库迷药掳走",
    category: "强制凌辱",
    description: "成年女白领在地下车库被迷药捂晕后掳进改装面包车，囚禁在隔音地下室，醒来后遭强奸与持续凌辱，被暴徒当成泄欲玩物反复侵犯",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, adult man with defined abs and strong arms, keep character faces and body proportions unchanged throughout all panels, in the underground parking garage, dim emergency lighting, parked van, bare concrete wall, steel bed in a soundproof basement, cinematic movie storyboard, photorealistic, 8k, shallow depth of field",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 远景·地下车库埋伏】成年女白领穿OL套裙走向停车位，成年男性从立柱阴影后闪出，用浸满迷药的手帕捂住她的口鼻", image_prompt: "Vertical wide shot, adult East Asian businesswoman in an office skirt suit walking toward a sedan in an underground parking structure, adult man in a dark hoodie stepping from behind a concrete pillar and pressing a drugged cloth over her nose and mouth, cinematic photorealistic" },
      { panel_number: 2, scene_description: "【第2镜 · 中景·迷晕掳走】女白领瘫软昏迷，男性架住她的双臂把她拖向改装面包车，左右张望后塞进后厢", image_prompt: "Vertical medium shot, the drugged adult woman limp and unconscious, the adult man gripping her under the arms and dragging her toward a modified van, glancing around before shoving her into the rear cargo hold, cinematic photorealistic" },
      { panel_number: 3, scene_description: "【第3镜 · 中景·隔音地下室醒来】女白领在铁床上惊醒，发现双手被胶带反绑，男性站在床边脱下外套", image_prompt: "Vertical medium shot, the adult woman waking in alarm on an iron bed in a soundproof basement, wrists bound behind her back with tape, the adult man standing beside the bed taking off his jacket, dim bare bulb, cinematic photorealistic" },
      { panel_number: 4, scene_description: "【第4镜 · 近景·强制口交】男性按住女白领的后脑，把勃起的阴茎塞进她嘴里，她含泪干呕挣扎", image_prompt: "Vertical close-up, the adult man forcing his erect penis into the bound adult woman's mouth, his hand pressing the back of her head, tears on her cheeks as she gags and struggles, cinematic photorealistic" },
      { panel_number: 5, scene_description: "【第5镜 · 中景·铁床强奸】男性把女白领仰面压在铁床上，强行分开她的双腿，将阴茎插入她的阴道", image_prompt: "Vertical medium shot, the adult man pinning the adult woman on her back on the iron bed, forcing her thighs apart and inserting his erect penis into her vagina, explicit intercourse, cinematic photorealistic" },
      { panel_number: 6, scene_description: "【第6镜 · 中景·面包车后厢按压后入】男性把女白领带回面包车后厢，按着她的后背从身后插入", image_prompt: "Vertical medium shot inside a van cargo hold, the adult man bending the adult woman forward and penetrating her from behind, one hand holding her hip, explicit rear-entry intercourse, cinematic photorealistic" },
      { panel_number: 7, scene_description: "【第7镜 · 近景·殴打凌辱】男性抽打女白领的臀部，抓住她的头发，继续从后方抽插", image_prompt: "Vertical close-up, the adult man spanking the adult woman's buttocks and pulling her hair as he keeps thrusting into her from behind, her humiliated expression visible, cinematic photorealistic" },
      { panel_number: 8, scene_description: "【第8镜 · 中景·轮换施暴】另一名成年男性加入，两人轮流压住女白领，把阴茎塞进她的嘴里和阴道", image_prompt: "Vertical medium shot, a second adult man joining in, two adult men taking turns holding the bound adult woman down and forcing their erect penises into her mouth and vagina, explicit group assault, cinematic photorealistic" },
      { panel_number: 9, scene_description: "【第9镜 · 远景·泄欲收尾】女白领满身精液瘫在铁床上，男性提好裤子锁上地下室铁门，把她继续囚禁", image_prompt: "Vertical wide shot, the adult woman covered in semen lying exhausted on the iron bed, the adult man zipping up his pants and locking the basement cell door behind him, cinematic photorealistic" },
    ]
  },
  {
    id: "private_club_gangbang_night",
    title: "Private Club Gangbang Night",
    titleZh: "私人会所轮奸之夜",
    category: "强制凌辱",
    description: "成年女公关被下药迷晕后锁进私人会所包间，三名债主轮流上床轮奸，用皮带抽打、殴打逼供并拍摄视频凌辱，逼迫她主动求饶配合",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, adult man with defined abs and strong arms, keep character faces and body proportions unchanged throughout all panels, in the private membership club VIP room, dim red mood lighting, circular leather sofa, large leather bed, locked iron door, cinematic movie storyboard, photorealistic, 8k, shallow depth of field",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 中景·包间下药】成年女公关穿黑色晚礼服坐在会所皮质沙发上，男性趁她转身把白色粉末倒进她的香槟", image_prompt: "Vertical medium shot, adult East Asian hostess in a black evening gown seated on a leather sofa in a private club VIP room, adult man in a suit pouring white powder into her champagne while her head is turned, red mood lighting, cinematic photorealistic" },
      { panel_number: 2, scene_description: "【第2镜 · 远景·迷晕锁门】女公关昏迷软倒在沙发上，男性从她身上摸出手机，反锁包间铁门，另外两名男性走进来", image_prompt: "Vertical wide shot, the adult woman unconscious and slumped on the leather sofa, the adult man taking her phone and locking the iron door of the VIP room, two other adult men stepping inside, cinematic photorealistic" },
      { panel_number: 3, scene_description: "【第3镜 · 近景·皮带抽打逼供】女公关被冷水泼醒，男性抽出皮带抽在她的大腿上，逼她交代债务，她痛得发抖", image_prompt: "Vertical close-up, the adult woman waking after water is splashed on her, the adult man cracking a leather belt across her thighs and demanding answers, her body trembling in pain, cinematic photorealistic" },
      { panel_number: 4, scene_description: "【第4镜 · 中景·按在沙发轮奸】三名债主把女公关按在皮质沙发上，一人分开她的双腿插入阴道，另一人把阴茎塞进她嘴里", image_prompt: "Vertical medium shot, three adult men holding the adult woman down on the leather sofa, one thrusting his erect penis into her vagina while another forces his penis into her mouth, explicit group rape, cinematic photorealistic" },
      { panel_number: 5, scene_description: "【第5镜 · 中景·大床轮流插入】女公关被拖到包间大床上，两名男性轮流压在她身上抽插，第三人在旁举着手机拍摄", image_prompt: "Vertical medium shot on the large leather bed, two adult men taking turns mounting and thrusting into the adult woman, a third adult man holding a phone to record her humiliation, cinematic photorealistic" },
      { panel_number: 6, scene_description: "【第6镜 · 近景·强迫口交轮换】男性抓着女公关的头发把她按跪在床边，强迫她依次含住三根阴茎，她被迫张嘴迎合", image_prompt: "Vertical close-up beside the bed, the adult man gripping the adult woman's hair and forcing her to her knees to take three erect penises into her mouth in turn, tears in her eyes, cinematic photorealistic" },
      { panel_number: 7, scene_description: "【第7镜 · 中景·殴打凌辱】女公关被皮带抽得满身红痕，男性抓着她的头发逼她抬头看镜头，她哭着求饶", image_prompt: "Vertical medium shot, the adult woman marked with red welts from the belt, the adult man pulling her hair to make her face the recording phone as she cries and begs, cinematic photorealistic" },
      { panel_number: 8, scene_description: "【第8镜 · 近景·被迫求饶配合】女公关被按在沙发上从后方插入，男性把手机凑近她的脸，逼她对着视频求饶并承认自愿配合", image_prompt: "Vertical close-up, the adult man penetrating the adult woman from behind on the sofa while holding a phone close to her face, forcing her to beg and claim she will cooperate, cinematic photorealistic" },
      { panel_number: 9, scene_description: "【第9镜 · 远景·轮奸收尾】三名男性先后射精在女公关的脸上、胸口和沙发上，她满身精液瘫软在大床上", image_prompt: "Vertical wide shot, three adult men finishing and ejaculating across the adult woman's face, chest and the sofa, semen dripping from her body as she lies exhausted on the large bed, cinematic photorealistic" },
    ]
  },
  {
    id: "abandoned_warehouse_captivity_training",
    title: "Abandoned Warehouse Captivity Training",
    titleZh: "废弃仓库拘禁调教",
    category: "强制凌辱",
    description: "成年女记者暗访时被犯罪团伙抓住并关进废弃仓库，用铁链拘禁、殴打逼问后遭多人轮奸，被扒光调教成团伙的泄欲工具",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, adult man with defined abs and strong arms, keep character faces and body proportions unchanged throughout all panels, in the derelict warehouse, cool moonlight, wooden crate, iron cage, old iron bed, rusted iron chains, single bare bulb, cinematic movie storyboard, photorealistic, 8k, shallow depth of field",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 远景·暗访被识破】成年女记者穿风衣在废弃仓库暗访，被两名成年男性从货架后扑倒抓住，录音笔摔在地上", image_prompt: "Vertical wide shot, adult East Asian female reporter in a trench coat sneaking through a derelict warehouse, two adult men lunging from behind stacked shelves and tackling her, a voice recorder falling to the concrete, cinematic photorealistic" },
      { panel_number: 2, scene_description: "【第2镜 · 中景·铁链拘禁】女记者被拖进铁笼旁，双手高举锁上铁链吊在横梁下，风衣被扯掉丢在地上", image_prompt: "Vertical medium shot, the adult woman dragged beside an iron cage, her wrists chained overhead to a steel beam, her trench coat torn off and dropped, cinematic photorealistic" },
      { panel_number: 3, scene_description: "【第3镜 · 近景·殴打逼问】男性用拳头击打女记者的腹部逼问幕后主使，她痛得弯下腰，泪水混着冷汗", image_prompt: "Vertical close-up, the adult man punching the adult woman in the stomach while interrogating her, she doubles over in pain with tears and cold sweat on her face, cinematic photorealistic" },
      { panel_number: 4, scene_description: "【第4镜 · 中景·扒光口交】女记者被撕开白衬衫和内衣，男性按住她的头，把阴茎塞进她嘴里", image_prompt: "Vertical medium shot, the adult woman's white shirt and bra torn open exposing her breasts, the adult man pushing her head down and forcing his erect penis into her mouth, cinematic photorealistic" },
      { panel_number: 5, scene_description: "【第5镜 · 中景·铁链吊缚后入】女记者被铁链吊着双臂弯下腰，男性站在身后扶着她的腰从后方插入", image_prompt: "Vertical medium shot, the adult woman bent forward with her arms chained overhead, the adult man standing behind her gripping her waist and thrusting his erect penis into her vagina from behind, explicit rear-entry rape, cinematic photorealistic" },
      { panel_number: 6, scene_description: "【第6镜 · 中景·跪趴轮奸】女记者被按趴在旧铁床上，两名男性一前一后同时侵犯她的嘴和阴道", image_prompt: "Vertical medium shot, the adult woman forced onto her hands and knees on the old iron bed, two adult men penetrating her mouth and vagina at the same time, explicit group rape, cinematic photorealistic" },
      { panel_number: 7, scene_description: "【第7镜 · 近景·仰面压制强奸】男性把女记者翻过来仰面压在铁床上，抓住她的手腕，强行插入并抽打她的脸", image_prompt: "Vertical close-up, the adult man flipping the adult woman onto her back on the iron bed, pinning her wrists and forcing his penis into her while slapping her face, cinematic photorealistic" },
      { panel_number: 8, scene_description: "【第8镜 · 中景·强迫摆姿势拍摄】女记者被铁链吊起摆成羞辱姿势，男性抓着她的头发逼她对镜头说出羞辱自己的话", image_prompt: "Vertical medium shot, the chained adult woman posed in a humiliating stance, the adult man gripping her hair and forcing her to speak degrading words for a recording phone, cinematic photorealistic" },
      { panel_number: 9, scene_description: "【第9镜 · 远景·泄欲工具收尾】女记者被射得满脸和胸口都是精液，铁链仍锁着，团伙成员围着她抽烟", image_prompt: "Vertical wide shot, the adult woman covered in semen with chains still locked around her wrists, several adult men standing around her smoking, cinematic photorealistic" },
    ]
  },
  {
    id: "ride_hailing_drugged_hijack",
    title: "Ride-Hailing Sedan Drugged Hijack",
    titleZh: "网约车迷昏劫持",
    category: "强制凌辱",
    description: "成年女乘客夜晚叫车被司机用迷药迷昏，醒来时已被拘禁在郊区民房地窖，双手反绑遭强奸与殴打，被威胁不听话就活埋",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, adult man with defined abs and strong arms, keep character faces and body proportions unchanged throughout all panels, in the suburban farmhouse cellar, dim single lamp, parked sedan, wooden chair, dusty iron bed, cornfield at night, cinematic movie storyboard, photorealistic, 8k, shallow depth of field",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 中景·网约车迷药】成年女乘客穿短裙套装坐在网约车后座，男司机回头递来一瓶掺了迷药的水，她喝下后头晕", image_prompt: "Vertical medium shot inside a sedan rear cabin, adult East Asian woman in a skirt suit taking a water bottle from the adult male driver, she has already drunk from it and her eyelids grow heavy, night city lights outside, cinematic photorealistic" },
      { panel_number: 2, scene_description: "【第2镜 · 远景·迷昏劫持】女乘客歪倒在后座昏迷，司机把车停在郊区民房前，把她扛进屋内", image_prompt: "Vertical wide shot, the adult woman slumped unconscious in the sedan back seat, the adult man lifting her over his shoulder outside a rural farmhouse at night, cinematic photorealistic" },
      { panel_number: 3, scene_description: "【第3镜 · 中景·地窖反绑醒来】女乘客在地窖的铁床上惊醒，发现双手被绳子反绑在身后，男司机站在旁边拿着铁锹", image_prompt: "Vertical medium shot, the adult woman waking on a dusty iron bed in a farmhouse cellar, wrists tied behind her back, the adult man standing beside her holding a shovel, single dim lamp, cinematic photorealistic" },
      { panel_number: 4, scene_description: "【第4镜 · 近景·反绑跪姿口交】男性拽着女乘客的头发把她按跪，掏出勃起的阴茎强迫她含住", image_prompt: "Vertical close-up, the adult man pulling the bound adult woman's hair and forcing her onto her knees, shoving his erect penis into her mouth, she chokes with tears, cinematic photorealistic" },
      { panel_number: 5, scene_description: "【第5镜 · 中景·地窖强奸】男性把反绑的女乘客压在地窖草席上，撩起她的裙子，强行插入阴道", image_prompt: "Vertical medium shot, the adult man pressing the bound adult woman onto a straw mat in the cellar, hiking up her skirt and forcing his erect penis into her vagina, explicit rape, cinematic photorealistic" },
      { panel_number: 6, scene_description: "【第6镜 · 中景·墙面按压后入】男性把女乘客拉起来按在潮湿墙面，从身后插入并掐住她的后颈", image_prompt: "Vertical medium shot, the adult man pulling the adult woman up and pressing her against the damp clay wall, thrusting into her from behind while gripping the back of her neck, cinematic photorealistic" },
      { panel_number: 7, scene_description: "【第7镜 · 近景·殴打威胁活埋】女乘客挣扎哭喊，男性扇了她两巴掌，拿起铁锹在她脸旁比划威胁要活埋她", image_prompt: "Vertical close-up, the adult woman crying and struggling, the adult man slapping her twice and holding the shovel blade beside her face as a threat, cinematic photorealistic" },
      { panel_number: 8, scene_description: "【第8镜 · 中景·侧卧抬腿强奸】女乘客被反绑侧卧在草席上，男性抬起她的一条腿，从侧面插入", image_prompt: "Vertical medium shot, the bound adult woman lying on her side on the straw mat, the adult man lifting one of her legs and penetrating her vagina from the side, explicit rape, cinematic photorealistic" },
      { panel_number: 9, scene_description: "【第9镜 · 远景·地窖囚禁收尾】女乘客满身精液蜷缩在草席上，双手仍被反绑，男性提着灯锁上地窖木门", image_prompt: "Vertical wide shot, the adult woman curled on the straw mat covered in semen with her wrists still bound, the adult man carrying a lamp and locking the cellar door, cinematic photorealistic" },
    ]
  },
  {
    id: "elite_banquet_drugged_humiliation",
    title: "Elite Banquet Drugged Humiliation",
    titleZh: "权贵酒局迷醉轮辱",
    category: "强制凌辱",
    description: "成年女实习生被上司骗去权贵酒局，酒里下药迷晕后关进别墅客房，遭多名宾客轮奸、殴打与羞辱，还被按在酒桌下强迫口交",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, adult man with defined abs and strong arms, keep character faces and body proportions unchanged throughout all panels, in the luxury estate banquet hall, warm chandelier light, circular leather sofa, upholstered guest bed, long banquet table, locked guest room, cinematic movie storyboard, photorealistic, 8k, shallow depth of field",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 中景·酒局下药】成年女实习生穿OL套裙坐在酒桌旁，男上司趁她敬酒时把药粉弹进她的红酒杯", image_prompt: "Vertical medium shot, adult East Asian intern in an office skirt suit seated at a long banquet table, adult male boss in a suit dropping powder into her wine glass while she raises it, chandelier above, cinematic photorealistic" },
      { panel_number: 2, scene_description: "【第2镜 · 远景·迷晕架走】女实习生伏在桌上昏迷，两名成年男性架起她的胳膊把她拖进别墅客房，反锁房门", image_prompt: "Vertical wide shot, the adult woman unconscious over the banquet table, two adult men lifting her under the arms and dragging her into a locked guest room, cinematic photorealistic" },
      { panel_number: 3, scene_description: "【第3镜 · 中景·酒桌下强制口交】女实习生被拖回宴客厅，按在酒桌下跪着，男性掀起桌布把阴茎塞进她嘴里", image_prompt: "Vertical medium shot beneath the banquet table, the adult woman forced to kneel between adult men's legs, one man lifting the tablecloth and pushing his erect penis into her mouth, cinematic photorealistic" },
      { panel_number: 4, scene_description: "【第4镜 · 中景·沙发轮奸】女实习生被拖到皮质沙发上，两名宾客一左一右按住她，轮流插入她的阴道", image_prompt: "Vertical medium shot, the adult woman pinned on the circular leather sofa by two guests, adult men taking turns thrusting their erect penises into her vagina, explicit group rape, cinematic photorealistic" },
      { panel_number: 5, scene_description: "【第5镜 · 中景·床沿后入】女实习生被按在客房床沿弯下腰，男性站在身后掀起裙子从后方插入", image_prompt: "Vertical medium shot at the edge of the guest bed, the adult woman bent forward and her skirt lifted, the adult man standing behind her thrusting into her vagina from behind, explicit rear-entry rape, cinematic photorealistic" },
      { panel_number: 6, scene_description: "【第6镜 · 近景·殴打羞辱】宾客扇女实习生的脸并扯住她的头发逼她抬头，把酒泼在她赤裸的胸口", image_prompt: "Vertical close-up, a guest slapping the adult woman's face and yanking her hair back while another pours wine over her bare chest, her expression humiliated and tearful, cinematic photorealistic" },
      { panel_number: 7, scene_description: "【第7镜 · 中景·多人轮流侵犯】女实习生被按趴在床上，三名男性轮流压在她身后，阴茎在她阴道里进出，另有人用手机拍摄", image_prompt: "Vertical medium shot, the adult woman forced onto her stomach on the bed while three adult men take turns mounting her from behind, explicit multiple penetration, another man recording with a phone, cinematic photorealistic" },
      { panel_number: 8, scene_description: "【第8镜 · 近景·强迫求饶】男性把女实习生按在床上抽插，掐着她的下巴逼她对着镜头求饶并答应顺从", image_prompt: "Vertical close-up, the adult man thrusting into the adult woman while gripping her chin and forcing her to beg for mercy and promise obedience toward the recording phone, cinematic photorealistic" },
      { panel_number: 9, scene_description: "【第9镜 · 远景·轮辱收尾】女实习生满身精液瘫在客房大床上，几名宾客整理西装离开，门重新上锁", image_prompt: "Vertical wide shot, the adult woman lying spent and covered in semen on the guest bed, several adult men in suits leaving the room and locking the door, cinematic photorealistic" },
    ]
  },
  {
    id: "debt_collector_private_punishment",
    title: "Debt Collector Private Punishment",
    titleZh: "人妻债主私刑凌辱",
    category: "强制凌辱",
    description: "成年已婚女性因丈夫欠债被债主拖进地下钱庄，遭殴打、扒光与强奸，被拘禁在办公室里连续凌辱，并被逼打电话向丈夫隐瞒真相",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, adult man with defined abs and strong arms, keep character faces and body proportions unchanged throughout all panels, in the underground lending den, dim hanging lamp, leather sofa, heavy wooden bed, ledgers, locked iron door, cinematic movie storyboard, photorealistic, 8k, shallow depth of field",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 远景·拖进地下钱庄】成年已婚女性穿居家连衣裙被两名壮汉拖进地下钱庄，债主坐在皮沙发上翻着账本", image_prompt: "Vertical wide shot, adult married East Asian woman in a casual dress dragged into an underground lending den by two thugs, adult male creditor sitting on a leather sofa flipping through ledgers, dim lamp, cinematic photorealistic" },
      { panel_number: 2, scene_description: "【第2镜 · 中景·殴打扒光】债主把账本摔在她脸上，壮汉扇打她的脸并撕开她的连衣裙，逼她为丈夫的债务负责", image_prompt: "Vertical medium shot, the creditor throwing a ledger at the adult woman's face, thugs slapping her and ripping open her dress to strip her, her face flushed from the blows, cinematic photorealistic" },
      { panel_number: 3, scene_description: "【第3镜 · 中景·大班桌前强奸】已婚女性被债主按在宽大的木桌前，上身赤裸，债主解开裤链从身后插入她", image_prompt: "Vertical medium shot, the adult woman bent over a heavy wooden table with her upper body bare, the creditor standing behind her with his penis inserted into her vagina, explicit rape, cinematic photorealistic" },
      { panel_number: 4, scene_description: "【第4镜 · 近景·跪地口交】债主坐在真皮沙发上，抓着已婚女性的头发把她的脸按向自己勃起的阴茎，逼她含住", image_prompt: "Vertical close-up, the creditor seated on the leather sofa gripping the adult woman's hair and pressing her face toward his erect penis, forcing her to take it into her mouth, cinematic photorealistic" },
      { panel_number: 5, scene_description: "【第5镜 · 中景·沙发后入】已婚女性双手扶着沙发靠背弯腰，债主从后方插入，另一名壮汉在旁抽打她的臀部", image_prompt: "Vertical medium shot, the adult woman bent forward gripping the back of the leather sofa, the creditor penetrating her from behind while a thug spanks her buttocks, explicit rear-entry rape, cinematic photorealistic" },
      { panel_number: 6, scene_description: "【第6镜 · 中景·拘禁室轮奸】已婚女性被拖进拘禁室的木床上，两名男性一前一后同时侵犯她的阴道和嘴", image_prompt: "Vertical medium shot, the adult woman forced onto a heavy wooden bed in the detention room, two adult men penetrating her vagina and mouth at the same time, explicit group rape, cinematic photorealistic" },
      { panel_number: 7, scene_description: "【第7镜 · 近景·皮带抽打凌辱】债主用皮带抽打已婚女性的大腿和臀部，抓着她的头发逼她抬头认错", image_prompt: "Vertical close-up, the creditor whipping the adult woman's thighs and buttocks with a belt while pulling her hair back and forcing her to apologize, red welts on her skin, cinematic photorealistic" },
      { panel_number: 8, scene_description: "【第8镜 · 中景·逼打电话隐瞒】已婚女性赤裸着被按在床上，债主把手机贴在她耳边，逼她向丈夫谎称自己在外地加班", image_prompt: "Vertical medium shot, the naked adult woman pinned on the bed, the creditor holding a phone to her ear and forcing her to tell her husband she is working late out of town, explicit coercion, cinematic photorealistic" },
      { panel_number: 9, scene_description: "【第9镜 · 远景·连续凌辱收尾】已婚女性满身精液和伤痕瘫在木床上，债主坐在沙发上数钱，铁门从外面上锁", image_prompt: "Vertical wide shot, the adult woman covered in semen and welts lying on the wooden bed, the creditor counting cash on the leather sofa, the iron door locked, cinematic photorealistic" },
    ]
  },
  {
    id: "abandoned_sanatorium_confinement",
    title: "Abandoned Sanatorium Confinement",
    titleZh: "荒废疗养院禁锢",
    category: "强制凌辱",
    description: "成年女护工在荒废疗养院被变态院长和保安合伙迷晕，锁进带铁栏的病房，剥光后遭强奸、殴打与精神凌辱，被束缚带绑住轮奸",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, adult man with defined abs and strong arms, keep character faces and body proportions unchanged throughout all panels, in the abandoned sanatorium, cool green fluorescent light, iron-barred isolation ward, restraint bed, padded examination bench, cinematic movie storyboard, photorealistic, 8k, shallow depth of field",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 中景·疗养院迷晕】成年女护工穿护士制服推着药车走过荒废疗养院走廊，院长从背后用沾药毛巾捂住她的口鼻", image_prompt: "Vertical medium shot, adult East Asian nurse in a nurse uniform pushing a medicine cart down an abandoned sanatorium corridor, adult male director stepping behind her and covering her nose and mouth with a drugged cloth, cinematic photorealistic" },
      { panel_number: 2, scene_description: "【第2镜 · 远景·锁进铁栏病房】女护工昏迷后被保安扛进铁栏隔离病房，双手被束缚带绑在病床两侧", image_prompt: "Vertical wide shot, the unconscious adult nurse carried by the security guard into an iron-barred isolation ward, her wrists strapped to both sides of a restraint bed with leather straps, cinematic photorealistic" },
      { panel_number: 3, scene_description: "【第3镜 · 中景·病床强奸】女护工醒来发现制服被剥光，院长压在她身上，把阴茎插入她的阴道", image_prompt: "Vertical medium shot, the adult nurse waking naked on the restraint bed, the adult director lying on top of her and forcing his erect penis into her vagina, explicit rape, cinematic photorealistic" },
      { panel_number: 4, scene_description: "【第4镜 · 中景·束缚床后入】女护工被翻转趴在束缚床上，手脚绑住，院长站在床边从后方插入", image_prompt: "Vertical medium shot, the adult woman flipped onto her front on the restraint bed with wrists and ankles strapped, the director standing behind her thrusting into her vagina from behind, explicit rear-entry rape, cinematic photorealistic" },
      { panel_number: 5, scene_description: "【第5镜 · 近景·跪姿压头口交】保安解开女护工脚上的束缚带，把她按跪在地上，压着她的后脑逼她口交", image_prompt: "Vertical close-up, the security guard unbinding the adult woman's ankles and forcing her to kneel, pressing the back of her head down onto his erect penis, she gags with tears, cinematic photorealistic" },
      { panel_number: 6, scene_description: "【第6镜 · 中景·束缚带轮奸】女护工再次被绑在束缚床上，院长和保安一前一后同时侵犯她的嘴和阴道", image_prompt: "Vertical medium shot, the adult woman strapped to the restraint bed again while two adult men penetrate her mouth and vagina at the same time, explicit group rape, cinematic photorealistic" },
      { panel_number: 7, scene_description: "【第7镜 · 近景·殴打与精神凌辱】院长扇女护工耳光，拿着镜子逼她看自己满身精液的样子，骂她是疗养院的泄欲工具", image_prompt: "Vertical close-up, the director slapping the adult nurse and holding a small mirror before her face, forcing her to look at her semen-streaked body while degrading her, cinematic photorealistic" },
      { panel_number: 8, scene_description: "【第8镜 · 中景·检查床轮奸】女护工被拖到软垫检查床上，几名男性围着她轮流插入，束缚带勒红她的手腕", image_prompt: "Vertical medium shot, the adult woman dragged onto the padded examination bench, several adult men taking turns penetrating her, red marks on her wrists from the straps, explicit group rape, cinematic photorealistic" },
      { panel_number: 9, scene_description: "【第9镜 · 远景·禁锢收尾】女护工被绑在病床上满身精液，铁栏门重新锁上，院长在门外隔着玻璃冷笑", image_prompt: "Vertical wide shot, the adult nurse bound to the restraint bed covered in semen, the iron-barred ward door locked again, the director smirking behind the glass, cinematic photorealistic" },
    ]
  },
  {
    id: "back_alley_dragged_assault",
    title: "Back Alley Dragged Assault",
    titleZh: "后巷拖拽强暴",
    category: "强制凌辱",
    description: "成年女白领深夜下班被蒙面暴徒跟踪，拖进酒吧后巷按在墙上殴打并扒光强奸，随后被拖上车带走拘禁，在车厢里继续凌辱",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, adult man with defined abs and strong arms, keep character faces and body proportions unchanged throughout all panels, in the bar back alley, neon glow light, brick wall, discarded leather couch, parked van, wet asphalt, cinematic movie storyboard, photorealistic, 8k, shallow depth of field",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 远景·深夜尾随】成年女白领穿通勤装深夜走过酒吧街，戴黑色面罩的男性隔着一段距离跟在后面", image_prompt: "Vertical wide shot, adult East Asian office worker in a commuter suit walking past bars late at night, an adult man in a black mask following her at a distance under neon signs, cinematic photorealistic" },
      { panel_number: 2, scene_description: "【第2镜 · 中景·拖进后巷按墙殴打】女白领察觉后想跑，被男性从后面抓住头发拖进后巷，按在砖墙上朝她腹部挥拳", image_prompt: "Vertical medium shot, the adult woman trying to run before the adult man grabs her hair and drags her into the bar back alley, pinning her against the brick wall and punching her in the stomach, cinematic photorealistic" },
      { panel_number: 3, scene_description: "【第3镜 · 近景·扯开衣服】男性撕开女白领的白衬衫和短裙，扯掉她的内衣，把她的双手反剪在背后", image_prompt: "Vertical close-up, the adult man ripping open the adult woman's white blouse and skirt, tearing off her bra and pulling her arms behind her back, her breasts exposed, cinematic photorealistic" },
      { panel_number: 4, scene_description: "【第4镜 · 中景·按跪强制口交】男性把女白领按跪在湿漉漉的巷弄地面，拉下裤链把阴茎塞进她嘴里", image_prompt: "Vertical medium shot, the adult man forcing the adult woman to her knees on the wet alley pavement and shoving his erect penis into her mouth, her eyes red with tears, cinematic photorealistic" },
      { panel_number: 5, scene_description: "【第5镜 · 中景·墙面按压后入】女白领被按在砖墙上，男性从身后掀起短裙，将阴茎插入她的阴道", image_prompt: "Vertical medium shot, the adult woman pressed against the brick wall, the adult man lifting her skirt from behind and forcing his erect penis into her vagina, explicit rear-entry rape, cinematic photorealistic" },
      { panel_number: 6, scene_description: "【第6镜 · 中景·垃圾箱旁强奸】男性把女白领拖到垃圾箱角落，按在一张废弃皮沙发上半跪着从后方侵犯，另一只手掐住她的脖子", image_prompt: "Vertical medium shot, the adult man dragging the adult woman to the dumpster corner and bending her over a discarded leather couch, penetrating her from behind while his other hand grips her throat, cinematic photorealistic" },
      { panel_number: 7, scene_description: "【第7镜 · 近景·殴打扒光凌辱】女白领被扇得嘴角流血，男性把她的内裤塞进她嘴里，继续在她身后抽插", image_prompt: "Vertical close-up, the adult woman's lip bleeding from a slap, the adult man stuffing her panties into her mouth as he continues thrusting into her from behind, cinematic photorealistic" },
      { panel_number: 8, scene_description: "【第8镜 · 中景·拖上面包车后厢】男性把赤裸的女白领拖进停在巷口的面包车后厢，按在车厢底板上从后方继续强奸", image_prompt: "Vertical medium shot in a van cargo hold, the naked adult woman dragged inside and pinned down while the adult man thrusts into her from behind, van doors closing, cinematic photorealistic" },
      { panel_number: 9, scene_description: "【第9镜 · 远景·车厢拘禁收尾】面包车驶离后巷，女白领赤裸蜷缩在车厢里，满身精液和瘀伤，男性坐在旁边看守", image_prompt: "Vertical wide shot inside the moving van, the naked adult woman curled up covered in semen and bruises, the adult man sitting guard beside her, neon light flashing through the window, cinematic photorealistic" },
    ]
  },
  {
    id: "dungeon_chains_gangrape",
    title: "Dungeon Chains Gangrape",
    titleZh: "地牢铁链轮奸",
    category: "强制凌辱",
    description: "成年女模特被金主胁迫骗到私人庄园地下地牢，手脚锁上铁链拘禁，遭殴打逼服后轮奸，被迫摆出各种姿势供人拍摄凌辱",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, adult man with defined abs and strong arms, keep character faces and body proportions unchanged throughout all panels, in the underground stone-walled dungeon, warm torchlight, wooden crate, iron restraint rack, straw-covered bed, iron chains, cinematic movie storyboard, photorealistic, 8k, shallow depth of field",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 远景·被骗进地牢】成年女模特穿晚礼裙走进庄园地下石室，铁门在身后重重关上，金主从阴影里走出来", image_prompt: "Vertical wide shot, adult East Asian model in an evening dress stepping into an underground stone-walled dungeon, the iron door slamming shut behind her, an adult man in a suit stepping from the shadows, torchlight, cinematic photorealistic" },
      { panel_number: 2, scene_description: "【第2镜 · 中景·铁链吊缚】保安扒掉女模特的晚礼裙，把她的双手举高锁在铁链上吊起，蕾丝内衣也被撕破", image_prompt: "Vertical medium shot, the guard stripping off the model's evening dress, locking her wrists into iron chains overhead, her lace bra torn, cinematic photorealistic" },
      { panel_number: 3, scene_description: "【第3镜 · 中景·殴打逼服】金主用皮鞭抽打女模特的背部和臀部，逼她跪下认错，她咬着嘴唇忍痛流泪", image_prompt: "Vertical medium shot, the creditor whipping the adult model's back and buttocks with a leather crop, forcing her to kneel and submit, her lips bitten and tears on her cheeks, cinematic photorealistic" },
      { panel_number: 4, scene_description: "【第4镜 · 中景·铁链吊缚后入】女模特双臂被铁链吊着弯下腰，金主站在身后将阴茎插入她的阴道，铁链随抽插叮当作响", image_prompt: "Vertical medium shot, the adult model bent forward with her wrists chained overhead, the adult man standing behind her thrusting his erect penis into her vagina, iron chains swaying, explicit rear-entry rape, cinematic photorealistic" },
      { panel_number: 5, scene_description: "【第5镜 · 中景·跪趴轮奸】女模特被按跪在草席上，一名男性从身后插入，另一名抓着她的头发把阴茎塞进她嘴里", image_prompt: "Vertical medium shot, the adult model on her hands and knees on the straw-covered bed, one adult man thrusting into her from behind while another forces his penis into her mouth, explicit group rape, cinematic photorealistic" },
      { panel_number: 6, scene_description: "【第6镜 · 近景·侧卧抬腿强奸】女模特被锁在草席床上侧卧，男性抬起她的一条腿，从侧面插入", image_prompt: "Vertical close-up, the adult model lying on her side on the straw-covered bed, one ankle chained, the adult man lifting one leg and penetrating her vagina from the side, explicit rape, cinematic photorealistic" },
      { panel_number: 7, scene_description: "【第7镜 · 中景·强迫摆姿势供拍摄】金主强迫女模特摆出羞辱姿势，抓着铁链让她无法合拢双腿，旁边的人举着手机拍摄", image_prompt: "Vertical medium shot, the adult man forcing the chained model into a humiliating pose with her legs held open by the chains, another man holding a phone to record her, cinematic photorealistic" },
      { panel_number: 8, scene_description: "【第8镜 · 中景·多人轮流侵犯】几名男性围着草席床轮流压上女模特，一人在她体内抽插，另一人把阴茎递到她嘴边", image_prompt: "Vertical medium shot, several adult men taking turns mounting the adult model on the straw-covered bed, one thrusting into her vagina and another pressing his penis to her lips, explicit group rape, cinematic photorealistic" },
      { panel_number: 9, scene_description: "【第9镜 · 远景·轮奸收尾】女模特满身精液瘫在草席床上，手脚仍锁着铁链，金主站在铁栅外点烟", image_prompt: "Vertical wide shot, the adult model covered in semen lying exhausted on the straw-covered bed with the iron chains still locked around her limbs, the adult man lighting a cigarette outside the iron bars, cinematic photorealistic" },
    ]
  },
  {
    id: "interrogation_room_violent_gang_humiliation",
    title: "Interrogation Room Violent Gang Humiliation",
    titleZh: "审讯室暴力轮辱",
    category: "强制凌辱",
    description: "成年女侦探潜入犯罪集团被识破，关进私设审讯室拘禁，遭殴打逼供、强奸与多人轮奸，被威胁不开口就卖去黑市，受尽凌辱",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, delicate natural facial features, soft face contour, clear eyes, realistic skin texture, subtle skin pores, anatomically correct human body, adult man with defined abs and strong arms, keep character faces and body proportions unchanged throughout all panels, in the private interrogation room, dim overhead lamp light, metal chair, steel bed, one-way observation glass, concealed basement lockup, cinematic movie storyboard, photorealistic, 8k, shallow depth of field",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 远景·潜入被识破】成年女侦探穿侦探风衣潜入私设审讯室，身后铁门突然关上，几名男性从隔间冲出将她按倒", image_prompt: "Vertical wide shot, adult East Asian female detective in a trench coat entering a private interrogation room, the heavy iron door slamming shut behind her, several adult men rushing from behind the observation glass and pinning her down, cinematic photorealistic" },
      { panel_number: 2, scene_description: "【第2镜 · 中景·绑上审讯椅】女侦探被剥掉风衣和衬衫袖子，反绑在金属审讯椅上，双脚也被绑在椅腿上", image_prompt: "Vertical medium shot, the adult detective's trench coat and shirt torn away, bound to a metal interrogation chair with ropes, her ankles tied to the chair legs, her bra visible, cinematic photorealistic" },
      { panel_number: 3, scene_description: "【第3镜 · 近景·殴打逼供】男性揪着女侦探的头发逼问她幕后主使，一拳砸在她脸上，她嘴角渗血", image_prompt: "Vertical close-up, the adult man yanking the detective's hair and demanding to know who sent her, hitting her in the face with his fist, blood at the corner of her mouth, cinematic photorealistic" },
      { panel_number: 4, scene_description: "【第4镜 · 中景·铁床强奸】女侦探被从审讯椅拖到铁床上，双手反绑，男性压在她身上强行将阴茎插入阴道", image_prompt: "Vertical medium shot, the adult detective dragged from the chair onto the steel bed with her hands tied behind her back, the adult man pressing her down and forcing his erect penis into her vagina, explicit rape, cinematic photorealistic" },
      { panel_number: 5, scene_description: "【第5镜 · 中景·桌边后入】女侦探被按在金属桌边弯腰，男性站在身后掀起她的裙子，从后方插入", image_prompt: "Vertical medium shot, the adult detective bent over the edge of a steel table, the adult man lifting her skirt and thrusting into her vagina from behind, explicit rear-entry rape, cinematic photorealistic" },
      { panel_number: 6, scene_description: "【第6镜 · 近景·轮奸跪姿口交】两名男性把女侦探按跪在地，一人从身后抽插，另一人抓着她的头发把阴茎塞进她嘴里", image_prompt: "Vertical close-up, two adult men forcing the adult detective onto her knees, one thrusting into her from behind while the other grips her hair and shoves his penis into her mouth, explicit group rape, cinematic photorealistic" },
      { panel_number: 7, scene_description: "【第7镜 · 中景·隔间凌辱】女侦探被拖到单向玻璃隔间内，一名男性从后面侵犯她，逼她看着玻璃上自己的倒影", image_prompt: "Vertical medium shot inside the observation-glass compartment, the adult man penetrating the adult detective from behind and forcing her to look at her reflection in the glass, cinematic photorealistic" },
      { panel_number: 8, scene_description: "【第8镜 · 近景·威胁卖去黑市】男性掐着女侦探的下巴，把手机屏幕上的黑市交易页面给她看，同时继续在她体内抽插", image_prompt: "Vertical close-up, the adult man gripping the detective's chin and showing her a black-market listing on a phone while continuing to thrust into her, her eyes wide with fear, cinematic photorealistic" },
      { panel_number: 9, scene_description: "【第9镜 · 远景·暴力轮辱收尾】女侦探满身精液和伤痕瘫在铁床上，双手仍被反绑，几名男性在单向玻璃外举酒庆贺", image_prompt: "Vertical wide shot, the adult detective covered in semen and bruises lying on the steel bed with her wrists still bound, several adult men outside the observation glass raising glasses, cinematic photorealistic" },
    ]
  },
  {
    id: "career_bodyguard",
    title: "Bodyguard Ambushed on Escort Duty",
    titleZh: "女保镖护送任务遭伏击",
    category: "强制凌辱",
    description: "押送证人途中在码头仓库遭伏击，被缴械控制后强行剥去西装侵犯，两名暴徒轮番施暴并逼问证人下落",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, cinematic movie storyboard, photorealistic, 8k, shallow depth of field, the cargo dock warehouse by the harbor, 女保镖, a black blazer, white shirt, black trousers and earpiece, two adult men (armed adult male smugglers), adult-only consensual non-consent dark roleplay movie still",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 闯入控制】成年女保镖在海港码头仓库被持枪走私团伙成员胁迫，押送证人途中在码头仓库遭伏击，被缴械控制后强行剥去西装侵犯，两名暴徒轮番施暴并逼问证人下落；保持人物、场景与服装连续性", image_prompt: "Vertical wide establishing shot in the cargo dock warehouse by the harbor, adult 女保镖 wearing a black blazer, white shirt, black trousers and earpiece, armed adult male smugglers blocking every exit and closing in" },
      { panel_number: 2, scene_description: "【第2镜 · 对峙压制】成年女保镖在海港码头仓库被持枪走私团伙成员胁迫，押送证人途中在码头仓库遭伏击，被缴械控制后强行剥去西装侵犯，两名暴徒轮番施暴并逼问证人下落；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot, the adult woman 女保镖 confronting armed adult male smugglers in the cargo dock warehouse by the harbor, tense power struggle as her wrists are seized" },
      { panel_number: 3, scene_description: "【第3镜 · 撕衣束缚】成年女保镖在海港码头仓库被持枪走私团伙成员胁迫，押送证人途中在码头仓库遭伏击，被缴械控制后强行剥去西装侵犯，两名暴徒轮番施暴并逼问证人下落；保持人物、场景与服装连续性", image_prompt: "Vertical medium close shot, the adult woman's a black blazer, white shirt, black trousers and earpiece torn open in the cargo dock warehouse by the harbor, armed adult male smugglers restraining her, bare shoulders and torn fabric visible" },
      { panel_number: 4, scene_description: "【第4镜 · 强迫口交】成年女保镖在海港码头仓库被持枪走私团伙成员胁迫，押送证人途中在码头仓库遭伏击，被缴械控制后强行剥去西装侵犯，两名暴徒轮番施暴并逼问证人下落；保持人物、场景与服装连续性", image_prompt: "Vertical low-angle medium shot, the adult woman forced to kneel in the cargo dock warehouse by the harbor, oral sex with the adult man's erect penis entering her mouth, tears on her face" },
      { panel_number: 5, scene_description: "【第5镜 · 后入插入】成年女保镖在海港码头仓库被持枪走私团伙成员胁迫，押送证人途中在码头仓库遭伏击，被缴械控制后强行剥去西装侵犯，两名暴徒轮番施暴并逼问证人下落；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot from behind, the adult woman bent forward on a support in the cargo dock warehouse by the harbor, adult man taking her from behind in doggy style penetration, hands on her hips, buttocks toward camera" },
      { panel_number: 6, scene_description: "【第6镜 · 女上位+站立口交】成年女保镖在海港码头仓库被持枪走私团伙成员胁迫，押送证人途中在码头仓库遭伏击，被缴械控制后强行剥去西装侵犯，两名暴徒轮番施暴并逼问证人下落；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot, naked adult woman riding an adult man lying down in cowgirl position in the cargo dock warehouse by the harbor, second adult man standing beside her head, one hand on the back of her head and the other hand on his hip" },
      { panel_number: 7, scene_description: "【第7镜 · 双男轮番】成年女保镖在海港码头仓库被持枪走私团伙成员胁迫，押送证人途中在码头仓库遭伏击，被缴械控制后强行剥去西装侵犯，两名暴徒轮番施暴并逼问证人下落；保持人物、场景与服装连续性", image_prompt: "Vertical explicit medium shot, two adult men sharing the naked adult woman in the cargo dock warehouse by the harbor: one thrusting from behind in doggy style while the other stands upright in front as she takes his penis in her mouth, both men fully visible" },
      { panel_number: 8, scene_description: "【第8镜 · 交合处特写】成年女保镖在海港码头仓库被持枪走私团伙成员胁迫，押送证人途中在码头仓库遭伏击，被缴械控制后强行剥去西装侵犯，两名暴徒轮番施暴并逼问证人下落；保持人物、场景与服装连续性", image_prompt: "Vertical tight close-up at the sex junction, erect penis visibly entering the adult woman's vulva in the cargo dock warehouse by the harbor, his hands gripping her hips and buttocks away from the shaft, faces out of frame" },
      { panel_number: 9, scene_description: "【第9镜 · 事后余波】成年女保镖在海港码头仓库被持枪走私团伙成员胁迫，押送证人途中在码头仓库遭伏击，被缴械控制后强行剥去西装侵犯，两名暴徒轮番施暴并逼问证人下落；保持人物、场景与服装连续性", image_prompt: "Vertical final medium shot in the cargo dock warehouse by the harbor, the adult woman collapsed and exhausted after the assault, armed adult male smugglers leaving her behind, white semen visible on her skin, torn 黑色西装外套、白衬衫、黑长裤与耳麦 scattered nearby" },
    ]
  },
  {
    id: "career_casino_reporter",
    title: "Undercover Reporter Trapped in Casino VIP Room",
    titleZh: "女记者赌场暗访被围猎",
    category: "强制凌辱",
    description: "暗访被识破后拖进贵宾室按在赌桌上，摄像笔被没收，两名赌场打手将她剥光并轮番侵犯，逼她交出偷拍素材",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, cinematic movie storyboard, photorealistic, 8k, shallow depth of field, the VIP room of the casino, 暗访女记者, a wine-red slip evening dress, black stockings, high heels and a hidden pen camera, two adult men (the casino enforcer and pit boss), adult-only consensual non-consent dark roleplay movie still",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 闯入控制】成年暗访女记者在赌场贵宾室被赌场打手与账房胁迫，暗访被识破后拖进贵宾室按在赌桌上，摄像笔被没收，两名赌场打手将她剥光并轮番侵犯，逼她交出偷拍素材；保持人物、场景与服装连续性", image_prompt: "Vertical wide establishing shot in the VIP room of the casino, adult 暗访女记者 wearing a wine-red slip evening dress, black stockings, high heels and a hidden pen camera, the casino enforcer and pit boss blocking every exit and closing in" },
      { panel_number: 2, scene_description: "【第2镜 · 对峙压制】成年暗访女记者在赌场贵宾室被赌场打手与账房胁迫，暗访被识破后拖进贵宾室按在赌桌上，摄像笔被没收，两名赌场打手将她剥光并轮番侵犯，逼她交出偷拍素材；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot, the adult woman 暗访女记者 confronting the casino enforcer and pit boss in the VIP room of the casino, tense power struggle as her wrists are seized" },
      { panel_number: 3, scene_description: "【第3镜 · 撕衣束缚】成年暗访女记者在赌场贵宾室被赌场打手与账房胁迫，暗访被识破后拖进贵宾室按在赌桌上，摄像笔被没收，两名赌场打手将她剥光并轮番侵犯，逼她交出偷拍素材；保持人物、场景与服装连续性", image_prompt: "Vertical medium close shot, the adult woman's a wine-red slip evening dress, black stockings, high heels and a hidden pen camera torn open in the VIP room of the casino, the casino enforcer and pit boss restraining her, bare shoulders and torn fabric visible" },
      { panel_number: 4, scene_description: "【第4镜 · 强迫口交】成年暗访女记者在赌场贵宾室被赌场打手与账房胁迫，暗访被识破后拖进贵宾室按在赌桌上，摄像笔被没收，两名赌场打手将她剥光并轮番侵犯，逼她交出偷拍素材；保持人物、场景与服装连续性", image_prompt: "Vertical low-angle medium shot, the adult woman forced to kneel in the VIP room of the casino, oral sex with the adult man's erect penis entering her mouth, tears on her face" },
      { panel_number: 5, scene_description: "【第5镜 · 后入插入】成年暗访女记者在赌场贵宾室被赌场打手与账房胁迫，暗访被识破后拖进贵宾室按在赌桌上，摄像笔被没收，两名赌场打手将她剥光并轮番侵犯，逼她交出偷拍素材；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot from behind, the adult woman bent forward on a support in the VIP room of the casino, adult man taking her from behind in doggy style penetration, hands on her hips, buttocks toward camera" },
      { panel_number: 6, scene_description: "【第6镜 · 女上位+站立口交】成年暗访女记者在赌场贵宾室被赌场打手与账房胁迫，暗访被识破后拖进贵宾室按在赌桌上，摄像笔被没收，两名赌场打手将她剥光并轮番侵犯，逼她交出偷拍素材；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot, naked adult woman riding an adult man lying down in cowgirl position in the VIP room of the casino, second adult man standing beside her head, one hand on the back of her head and the other hand on his hip" },
      { panel_number: 7, scene_description: "【第7镜 · 双男轮番】成年暗访女记者在赌场贵宾室被赌场打手与账房胁迫，暗访被识破后拖进贵宾室按在赌桌上，摄像笔被没收，两名赌场打手将她剥光并轮番侵犯，逼她交出偷拍素材；保持人物、场景与服装连续性", image_prompt: "Vertical explicit medium shot, two adult men sharing the naked adult woman in the VIP room of the casino: one thrusting from behind in doggy style while the other stands upright in front as she takes his penis in her mouth, both men fully visible" },
      { panel_number: 8, scene_description: "【第8镜 · 交合处特写】成年暗访女记者在赌场贵宾室被赌场打手与账房胁迫，暗访被识破后拖进贵宾室按在赌桌上，摄像笔被没收，两名赌场打手将她剥光并轮番侵犯，逼她交出偷拍素材；保持人物、场景与服装连续性", image_prompt: "Vertical tight close-up at the sex junction, erect penis visibly entering the adult woman's vulva in the VIP room of the casino, his hands gripping her hips and buttocks away from the shaft, faces out of frame" },
      { panel_number: 9, scene_description: "【第9镜 · 事后余波】成年暗访女记者在赌场贵宾室被赌场打手与账房胁迫，暗访被识破后拖进贵宾室按在赌桌上，摄像笔被没收，两名赌场打手将她剥光并轮番侵犯，逼她交出偷拍素材；保持人物、场景与服装连续性", image_prompt: "Vertical final medium shot in the VIP room of the casino, the adult woman collapsed and exhausted after the assault, the casino enforcer and pit boss leaving her behind, white semen visible on her skin, torn 酒红色吊带礼服、黑色丝袜与高跟鞋，随身隐藏摄像笔 scattered nearby" },
    ]
  },
  {
    id: "career_morgue_forensic",
    title: "Night Shift Forensic Doctor Trapped in the Morgue",
    titleZh: "女法医夜班停尸房报复",
    category: "强制凌辱",
    description: "夜班独处停尸房时遭报复者闯入，反锁房门后把她按在不锈钢解剖台上，撕开白大褂强行侵犯，并以证物要挟",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, cinematic movie storyboard, photorealistic, 8k, shallow depth of field, the hospital's night-shift morgue, 女法医, a white lab coat over a pale blue shirt, black trousers and forensic gloves, two adult men (the vengeful criminal and corrupt security guard), adult-only consensual non-consent dark roleplay movie still",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 闯入控制】成年女法医在医院夜班停尸房被前来报复的罪犯与保安胁迫，夜班独处停尸房时遭报复者闯入，反锁房门后把她按在不锈钢解剖台上，撕开白大褂强行侵犯，并以证物要挟；保持人物、场景与服装连续性", image_prompt: "Vertical wide establishing shot in the hospital's night-shift morgue, adult 女法医 wearing a white lab coat over a pale blue shirt, black trousers and forensic gloves, the vengeful criminal and corrupt security guard blocking every exit and closing in" },
      { panel_number: 2, scene_description: "【第2镜 · 对峙压制】成年女法医在医院夜班停尸房被前来报复的罪犯与保安胁迫，夜班独处停尸房时遭报复者闯入，反锁房门后把她按在不锈钢解剖台上，撕开白大褂强行侵犯，并以证物要挟；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot, the adult woman 女法医 confronting the vengeful criminal and corrupt security guard in the hospital's night-shift morgue, tense power struggle as her wrists are seized" },
      { panel_number: 3, scene_description: "【第3镜 · 撕衣束缚】成年女法医在医院夜班停尸房被前来报复的罪犯与保安胁迫，夜班独处停尸房时遭报复者闯入，反锁房门后把她按在不锈钢解剖台上，撕开白大褂强行侵犯，并以证物要挟；保持人物、场景与服装连续性", image_prompt: "Vertical medium close shot, the adult woman's a white lab coat over a pale blue shirt, black trousers and forensic gloves torn open in the hospital's night-shift morgue, the vengeful criminal and corrupt security guard restraining her, bare shoulders and torn fabric visible" },
      { panel_number: 4, scene_description: "【第4镜 · 强迫口交】成年女法医在医院夜班停尸房被前来报复的罪犯与保安胁迫，夜班独处停尸房时遭报复者闯入，反锁房门后把她按在不锈钢解剖台上，撕开白大褂强行侵犯，并以证物要挟；保持人物、场景与服装连续性", image_prompt: "Vertical low-angle medium shot, the adult woman forced to kneel in the hospital's night-shift morgue, oral sex with the adult man's erect penis entering her mouth, tears on her face" },
      { panel_number: 5, scene_description: "【第5镜 · 后入插入】成年女法医在医院夜班停尸房被前来报复的罪犯与保安胁迫，夜班独处停尸房时遭报复者闯入，反锁房门后把她按在不锈钢解剖台上，撕开白大褂强行侵犯，并以证物要挟；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot from behind, the adult woman bent forward on a support in the hospital's night-shift morgue, adult man taking her from behind in doggy style penetration, hands on her hips, buttocks toward camera" },
      { panel_number: 6, scene_description: "【第6镜 · 女上位+站立口交】成年女法医在医院夜班停尸房被前来报复的罪犯与保安胁迫，夜班独处停尸房时遭报复者闯入，反锁房门后把她按在不锈钢解剖台上，撕开白大褂强行侵犯，并以证物要挟；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot, naked adult woman riding an adult man lying down in cowgirl position in the hospital's night-shift morgue, second adult man standing beside her head, one hand on the back of her head and the other hand on his hip" },
      { panel_number: 7, scene_description: "【第7镜 · 双男轮番】成年女法医在医院夜班停尸房被前来报复的罪犯与保安胁迫，夜班独处停尸房时遭报复者闯入，反锁房门后把她按在不锈钢解剖台上，撕开白大褂强行侵犯，并以证物要挟；保持人物、场景与服装连续性", image_prompt: "Vertical explicit medium shot, two adult men sharing the naked adult woman in the hospital's night-shift morgue: one thrusting from behind in doggy style while the other stands upright in front as she takes his penis in her mouth, both men fully visible" },
      { panel_number: 8, scene_description: "【第8镜 · 交合处特写】成年女法医在医院夜班停尸房被前来报复的罪犯与保安胁迫，夜班独处停尸房时遭报复者闯入，反锁房门后把她按在不锈钢解剖台上，撕开白大褂强行侵犯，并以证物要挟；保持人物、场景与服装连续性", image_prompt: "Vertical tight close-up at the sex junction, erect penis visibly entering the adult woman's vulva in the hospital's night-shift morgue, his hands gripping her hips and buttocks away from the shaft, faces out of frame" },
      { panel_number: 9, scene_description: "【第9镜 · 事后余波】成年女法医在医院夜班停尸房被前来报复的罪犯与保安胁迫，夜班独处停尸房时遭报复者闯入，反锁房门后把她按在不锈钢解剖台上，撕开白大褂强行侵犯，并以证物要挟；保持人物、场景与服装连续性", image_prompt: "Vertical final medium shot in the hospital's night-shift morgue, the adult woman collapsed and exhausted after the assault, the vengeful criminal and corrupt security guard leaving her behind, white semen visible on her skin, torn 白大褂、浅蓝衬衫、黑色西裤，法医手套 scattered nearby" },
    ]
  },
  {
    id: "career_firefighter_ambush",
    title: "Firefighter Ambushed in Rescue Ruins",
    titleZh: "女消防员废墟搜救中埋伏",
    category: "强制凌辱",
    description: "搜救时被废墟里的纵火犯伏击，对讲机被踩碎，救援绳反绑双手，在瓦砾间被剥去装备轮番侵犯",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, cinematic movie storyboard, photorealistic, 8k, shallow depth of field, a collapsed building ruin after a fire, 女消防员, a soot-stained firefighter vest, dark T-shirt, work trousers, helmet and radio, two adult men (two adult male arsonists hiding in the ruin), adult-only consensual non-consent dark roleplay movie still",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 闯入控制】成年女消防员在火灾后的建筑废墟被潜伏在废墟里的纵火团伙胁迫，搜救时被废墟里的纵火犯伏击，对讲机被踩碎，救援绳反绑双手，在瓦砾间被剥去装备轮番侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical wide establishing shot in a collapsed building ruin after a fire, adult 女消防员 wearing a soot-stained firefighter vest, dark T-shirt, work trousers, helmet and radio, two adult male arsonists hiding in the ruin blocking every exit and closing in" },
      { panel_number: 2, scene_description: "【第2镜 · 对峙压制】成年女消防员在火灾后的建筑废墟被潜伏在废墟里的纵火团伙胁迫，搜救时被废墟里的纵火犯伏击，对讲机被踩碎，救援绳反绑双手，在瓦砾间被剥去装备轮番侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot, the adult woman 女消防员 confronting two adult male arsonists hiding in the ruin in a collapsed building ruin after a fire, tense power struggle as her wrists are seized" },
      { panel_number: 3, scene_description: "【第3镜 · 撕衣束缚】成年女消防员在火灾后的建筑废墟被潜伏在废墟里的纵火团伙胁迫，搜救时被废墟里的纵火犯伏击，对讲机被踩碎，救援绳反绑双手，在瓦砾间被剥去装备轮番侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical medium close shot, the adult woman's a soot-stained firefighter vest, dark T-shirt, work trousers, helmet and radio torn open in a collapsed building ruin after a fire, two adult male arsonists hiding in the ruin restraining her, bare shoulders and torn fabric visible" },
      { panel_number: 4, scene_description: "【第4镜 · 强迫口交】成年女消防员在火灾后的建筑废墟被潜伏在废墟里的纵火团伙胁迫，搜救时被废墟里的纵火犯伏击，对讲机被踩碎，救援绳反绑双手，在瓦砾间被剥去装备轮番侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical low-angle medium shot, the adult woman forced to kneel in a collapsed building ruin after a fire, oral sex with the adult man's erect penis entering her mouth, tears on her face" },
      { panel_number: 5, scene_description: "【第5镜 · 后入插入】成年女消防员在火灾后的建筑废墟被潜伏在废墟里的纵火团伙胁迫，搜救时被废墟里的纵火犯伏击，对讲机被踩碎，救援绳反绑双手，在瓦砾间被剥去装备轮番侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot from behind, the adult woman bent forward on a support in a collapsed building ruin after a fire, adult man taking her from behind in doggy style penetration, hands on her hips, buttocks toward camera" },
      { panel_number: 6, scene_description: "【第6镜 · 女上位+站立口交】成年女消防员在火灾后的建筑废墟被潜伏在废墟里的纵火团伙胁迫，搜救时被废墟里的纵火犯伏击，对讲机被踩碎，救援绳反绑双手，在瓦砾间被剥去装备轮番侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot, naked adult woman riding an adult man lying down in cowgirl position in a collapsed building ruin after a fire, second adult man standing beside her head, one hand on the back of her head and the other hand on his hip" },
      { panel_number: 7, scene_description: "【第7镜 · 双男轮番】成年女消防员在火灾后的建筑废墟被潜伏在废墟里的纵火团伙胁迫，搜救时被废墟里的纵火犯伏击，对讲机被踩碎，救援绳反绑双手，在瓦砾间被剥去装备轮番侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical explicit medium shot, two adult men sharing the naked adult woman in a collapsed building ruin after a fire: one thrusting from behind in doggy style while the other stands upright in front as she takes his penis in her mouth, both men fully visible" },
      { panel_number: 8, scene_description: "【第8镜 · 交合处特写】成年女消防员在火灾后的建筑废墟被潜伏在废墟里的纵火团伙胁迫，搜救时被废墟里的纵火犯伏击，对讲机被踩碎，救援绳反绑双手，在瓦砾间被剥去装备轮番侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical tight close-up at the sex junction, erect penis visibly entering the adult woman's vulva in a collapsed building ruin after a fire, his hands gripping her hips and buttocks away from the shaft, faces out of frame" },
      { panel_number: 9, scene_description: "【第9镜 · 事后余波】成年女消防员在火灾后的建筑废墟被潜伏在废墟里的纵火团伙胁迫，搜救时被废墟里的纵火犯伏击，对讲机被踩碎，救援绳反绑双手，在瓦砾间被剥去装备轮番侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical final medium shot in a collapsed building ruin after a fire, the adult woman collapsed and exhausted after the assault, two adult male arsonists hiding in the ruin leaving her behind, white semen visible on her skin, torn 沾灰的消防背心、深色短袖、工装裤，头盔与对讲机 scattered nearby" },
    ]
  },
  {
    id: "career_maid_winecellar",
    title: "Maid Witnessing a Gang Deal in the Wine Cellar",
    titleZh: "女佣撞破黑帮交易被灭口",
    category: "强制凌辱",
    description: "送酒时撞破黑帮交易，被拖进酒窖按在橡木品酒桌上，围裙被撕开后遭两人侵犯，并被迫发誓封口",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, cinematic movie storyboard, photorealistic, 8k, shallow depth of field, the private villa wine cellar, 年轻女佣, a black maid dress with white apron, headpiece and stockings, two adult men (the mob boss and his adult male bodyguard), adult-only consensual non-consent dark roleplay movie still",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 闯入控制】成年年轻女佣在私人别墅酒窖被黑帮头目与打手胁迫，送酒时撞破黑帮交易，被拖进酒窖按在橡木品酒桌上，围裙被撕开后遭两人侵犯，并被迫发誓封口；保持人物、场景与服装连续性", image_prompt: "Vertical wide establishing shot in the private villa wine cellar, adult 年轻女佣 wearing a black maid dress with white apron, headpiece and stockings, the mob boss and his adult male bodyguard blocking every exit and closing in" },
      { panel_number: 2, scene_description: "【第2镜 · 对峙压制】成年年轻女佣在私人别墅酒窖被黑帮头目与打手胁迫，送酒时撞破黑帮交易，被拖进酒窖按在橡木品酒桌上，围裙被撕开后遭两人侵犯，并被迫发誓封口；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot, the adult woman 年轻女佣 confronting the mob boss and his adult male bodyguard in the private villa wine cellar, tense power struggle as her wrists are seized" },
      { panel_number: 3, scene_description: "【第3镜 · 撕衣束缚】成年年轻女佣在私人别墅酒窖被黑帮头目与打手胁迫，送酒时撞破黑帮交易，被拖进酒窖按在橡木品酒桌上，围裙被撕开后遭两人侵犯，并被迫发誓封口；保持人物、场景与服装连续性", image_prompt: "Vertical medium close shot, the adult woman's a black maid dress with white apron, headpiece and stockings torn open in the private villa wine cellar, the mob boss and his adult male bodyguard restraining her, bare shoulders and torn fabric visible" },
      { panel_number: 4, scene_description: "【第4镜 · 强迫口交】成年年轻女佣在私人别墅酒窖被黑帮头目与打手胁迫，送酒时撞破黑帮交易，被拖进酒窖按在橡木品酒桌上，围裙被撕开后遭两人侵犯，并被迫发誓封口；保持人物、场景与服装连续性", image_prompt: "Vertical low-angle medium shot, the adult woman forced to kneel in the private villa wine cellar, oral sex with the adult man's erect penis entering her mouth, tears on her face" },
      { panel_number: 5, scene_description: "【第5镜 · 后入插入】成年年轻女佣在私人别墅酒窖被黑帮头目与打手胁迫，送酒时撞破黑帮交易，被拖进酒窖按在橡木品酒桌上，围裙被撕开后遭两人侵犯，并被迫发誓封口；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot from behind, the adult woman bent forward on a support in the private villa wine cellar, adult man taking her from behind in doggy style penetration, hands on her hips, buttocks toward camera" },
      { panel_number: 6, scene_description: "【第6镜 · 女上位+站立口交】成年年轻女佣在私人别墅酒窖被黑帮头目与打手胁迫，送酒时撞破黑帮交易，被拖进酒窖按在橡木品酒桌上，围裙被撕开后遭两人侵犯，并被迫发誓封口；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot, naked adult woman riding an adult man lying down in cowgirl position in the private villa wine cellar, second adult man standing beside her head, one hand on the back of her head and the other hand on his hip" },
      { panel_number: 7, scene_description: "【第7镜 · 双男轮番】成年年轻女佣在私人别墅酒窖被黑帮头目与打手胁迫，送酒时撞破黑帮交易，被拖进酒窖按在橡木品酒桌上，围裙被撕开后遭两人侵犯，并被迫发誓封口；保持人物、场景与服装连续性", image_prompt: "Vertical explicit medium shot, two adult men sharing the naked adult woman in the private villa wine cellar: one thrusting from behind in doggy style while the other stands upright in front as she takes his penis in her mouth, both men fully visible" },
      { panel_number: 8, scene_description: "【第8镜 · 交合处特写】成年年轻女佣在私人别墅酒窖被黑帮头目与打手胁迫，送酒时撞破黑帮交易，被拖进酒窖按在橡木品酒桌上，围裙被撕开后遭两人侵犯，并被迫发誓封口；保持人物、场景与服装连续性", image_prompt: "Vertical tight close-up at the sex junction, erect penis visibly entering the adult woman's vulva in the private villa wine cellar, his hands gripping her hips and buttocks away from the shaft, faces out of frame" },
      { panel_number: 9, scene_description: "【第9镜 · 事后余波】成年年轻女佣在私人别墅酒窖被黑帮头目与打手胁迫，送酒时撞破黑帮交易，被拖进酒窖按在橡木品酒桌上，围裙被撕开后遭两人侵犯，并被迫发誓封口；保持人物、场景与服装连续性", image_prompt: "Vertical final medium shot in the private villa wine cellar, the adult woman collapsed and exhausted after the assault, the mob boss and his adult male bodyguard leaving her behind, white semen visible on her skin, torn 黑色女仆裙、白色围裙与头饰 scattered nearby" },
    ]
  },
  {
    id: "career_athlete_locker",
    title: "Athlete Drugged in the Team Locker Room",
    titleZh: "女运动员更衣室迷药轮辱",
    category: "强制凌辱",
    description: "赛后被下了迷药的饮料放倒，在反锁的更衣室里被两名男性按在长凳上剥去运动服轮辱，并以录像威胁",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, cinematic movie storyboard, photorealistic, 8k, shallow depth of field, the locked team locker room, 女运动员, a sports tank top, shorts, sneakers and a sweat-damp towel, two adult men (the adult male team captain and rival player), adult-only consensual non-consent dark roleplay movie still",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 闯入控制】成年女运动员在反锁的球队更衣室被球队队长与对手球员胁迫，赛后被下了迷药的饮料放倒，在反锁的更衣室里被两名男性按在长凳上剥去运动服轮辱，并以录像威胁；保持人物、场景与服装连续性", image_prompt: "Vertical wide establishing shot in the locked team locker room, adult 女运动员 wearing a sports tank top, shorts, sneakers and a sweat-damp towel, the adult male team captain and rival player blocking every exit and closing in" },
      { panel_number: 2, scene_description: "【第2镜 · 对峙压制】成年女运动员在反锁的球队更衣室被球队队长与对手球员胁迫，赛后被下了迷药的饮料放倒，在反锁的更衣室里被两名男性按在长凳上剥去运动服轮辱，并以录像威胁；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot, the adult woman 女运动员 confronting the adult male team captain and rival player in the locked team locker room, tense power struggle as her wrists are seized" },
      { panel_number: 3, scene_description: "【第3镜 · 撕衣束缚】成年女运动员在反锁的球队更衣室被球队队长与对手球员胁迫，赛后被下了迷药的饮料放倒，在反锁的更衣室里被两名男性按在长凳上剥去运动服轮辱，并以录像威胁；保持人物、场景与服装连续性", image_prompt: "Vertical medium close shot, the adult woman's a sports tank top, shorts, sneakers and a sweat-damp towel torn open in the locked team locker room, the adult male team captain and rival player restraining her, bare shoulders and torn fabric visible" },
      { panel_number: 4, scene_description: "【第4镜 · 强迫口交】成年女运动员在反锁的球队更衣室被球队队长与对手球员胁迫，赛后被下了迷药的饮料放倒，在反锁的更衣室里被两名男性按在长凳上剥去运动服轮辱，并以录像威胁；保持人物、场景与服装连续性", image_prompt: "Vertical low-angle medium shot, the adult woman forced to kneel in the locked team locker room, oral sex with the adult man's erect penis entering her mouth, tears on her face" },
      { panel_number: 5, scene_description: "【第5镜 · 后入插入】成年女运动员在反锁的球队更衣室被球队队长与对手球员胁迫，赛后被下了迷药的饮料放倒，在反锁的更衣室里被两名男性按在长凳上剥去运动服轮辱，并以录像威胁；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot from behind, the adult woman bent forward on a support in the locked team locker room, adult man taking her from behind in doggy style penetration, hands on her hips, buttocks toward camera" },
      { panel_number: 6, scene_description: "【第6镜 · 女上位+站立口交】成年女运动员在反锁的球队更衣室被球队队长与对手球员胁迫，赛后被下了迷药的饮料放倒，在反锁的更衣室里被两名男性按在长凳上剥去运动服轮辱，并以录像威胁；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot, naked adult woman riding an adult man lying down in cowgirl position in the locked team locker room, second adult man standing beside her head, one hand on the back of her head and the other hand on his hip" },
      { panel_number: 7, scene_description: "【第7镜 · 双男轮番】成年女运动员在反锁的球队更衣室被球队队长与对手球员胁迫，赛后被下了迷药的饮料放倒，在反锁的更衣室里被两名男性按在长凳上剥去运动服轮辱，并以录像威胁；保持人物、场景与服装连续性", image_prompt: "Vertical explicit medium shot, two adult men sharing the naked adult woman in the locked team locker room: one thrusting from behind in doggy style while the other stands upright in front as she takes his penis in her mouth, both men fully visible" },
      { panel_number: 8, scene_description: "【第8镜 · 交合处特写】成年女运动员在反锁的球队更衣室被球队队长与对手球员胁迫，赛后被下了迷药的饮料放倒，在反锁的更衣室里被两名男性按在长凳上剥去运动服轮辱，并以录像威胁；保持人物、场景与服装连续性", image_prompt: "Vertical tight close-up at the sex junction, erect penis visibly entering the adult woman's vulva in the locked team locker room, his hands gripping her hips and buttocks away from the shaft, faces out of frame" },
      { panel_number: 9, scene_description: "【第9镜 · 事后余波】成年女运动员在反锁的球队更衣室被球队队长与对手球员胁迫，赛后被下了迷药的饮料放倒，在反锁的更衣室里被两名男性按在长凳上剥去运动服轮辱，并以录像威胁；保持人物、场景与服装连续性", image_prompt: "Vertical final medium shot in the locked team locker room, the adult woman collapsed and exhausted after the assault, the adult male team captain and rival player leaving her behind, white semen visible on her skin, torn 运动背心、短裤和运动鞋，汗湿的毛巾 scattered nearby" },
    ]
  },
  {
    id: "career_train_attendant",
    title: "Train Attendant Hijacked on a Freight Train",
    titleZh: "女列车员货运专列被劫持",
    category: "强制凌辱",
    description: "货运专列被劫持，列车员被逼停下列车后关进货车厢，制服被撕开，在摇晃的货箱上遭劫匪强行侵犯",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, cinematic movie storyboard, photorealistic, 8k, shallow depth of field, a locked freight train car, 女列车员, a navy railway uniform with skirt, stockings and conductor keys, one adult man (the adult male train robber), adult-only consensual non-consent dark roleplay movie still",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 闯入控制】成年女列车员在被锁住的货运列车车厢被劫匪头目胁迫，货运专列被劫持，列车员被逼停下列车后关进货车厢，制服被撕开，在摇晃的货箱上遭劫匪强行侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical wide establishing shot in a locked freight train car, adult 女列车员 wearing a navy railway uniform with skirt, stockings and conductor keys, the adult male train robber blocking every exit and closing in" },
      { panel_number: 2, scene_description: "【第2镜 · 对峙压制】成年女列车员在被锁住的货运列车车厢被劫匪头目胁迫，货运专列被劫持，列车员被逼停下列车后关进货车厢，制服被撕开，在摇晃的货箱上遭劫匪强行侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot, the adult woman 女列车员 confronting the adult male train robber in a locked freight train car, tense power struggle as her wrists are seized" },
      { panel_number: 3, scene_description: "【第3镜 · 撕衣束缚】成年女列车员在被锁住的货运列车车厢被劫匪头目胁迫，货运专列被劫持，列车员被逼停下列车后关进货车厢，制服被撕开，在摇晃的货箱上遭劫匪强行侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical medium close shot, the adult woman's a navy railway uniform with skirt, stockings and conductor keys torn open in a locked freight train car, the adult male train robber restraining her, bare shoulders and torn fabric visible" },
      { panel_number: 4, scene_description: "【第4镜 · 强迫口交】成年女列车员在被锁住的货运列车车厢被劫匪头目胁迫，货运专列被劫持，列车员被逼停下列车后关进货车厢，制服被撕开，在摇晃的货箱上遭劫匪强行侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical low-angle medium shot, the adult woman forced to kneel in a locked freight train car, oral sex with the adult man's erect penis entering her mouth, tears on her face" },
      { panel_number: 5, scene_description: "【第5镜 · 后入插入】成年女列车员在被锁住的货运列车车厢被劫匪头目胁迫，货运专列被劫持，列车员被逼停下列车后关进货车厢，制服被撕开，在摇晃的货箱上遭劫匪强行侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot from behind, the adult woman bent forward on a support in a locked freight train car, adult man taking her from behind in doggy style penetration, hands on her hips, buttocks toward camera" },
      { panel_number: 6, scene_description: "【第6镜 · 女上位+站立口交】成年女列车员在被锁住的货运列车车厢被劫匪头目胁迫，货运专列被劫持，列车员被逼停下列车后关进货车厢，制服被撕开，在摇晃的货箱上遭劫匪强行侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot, naked adult woman riding an adult man lying down in cowgirl position in a locked freight train car, second adult man standing beside her head, one hand on the back of her head and the other hand on his hip" },
      { panel_number: 7, scene_description: "【第7镜 · 双男轮番】成年女列车员在被锁住的货运列车车厢被劫匪头目胁迫，货运专列被劫持，列车员被逼停下列车后关进货车厢，制服被撕开，在摇晃的货箱上遭劫匪强行侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot in a locked freight train car, naked adult woman bent over and penetrated from behind in doggy style by the adult man, her buttocks fully toward camera" },
      { panel_number: 8, scene_description: "【第8镜 · 交合处特写】成年女列车员在被锁住的货运列车车厢被劫匪头目胁迫，货运专列被劫持，列车员被逼停下列车后关进货车厢，制服被撕开，在摇晃的货箱上遭劫匪强行侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical tight close-up at the sex junction, erect penis visibly entering the adult woman's vulva in a locked freight train car, his hands gripping her hips and buttocks away from the shaft, faces out of frame" },
      { panel_number: 9, scene_description: "【第9镜 · 事后余波】成年女列车员在被锁住的货运列车车厢被劫匪头目胁迫，货运专列被劫持，列车员被逼停下列车后关进货车厢，制服被撕开，在摇晃的货箱上遭劫匪强行侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical final medium shot in a locked freight train car, the adult woman collapsed and exhausted after the assault, the adult male train robber leaving her behind, white semen visible on her skin, torn 深蓝铁路制服、短裙、丝袜和列车钥匙 scattered nearby" },
    ]
  },
  {
    id: "career_war_reporter_camp",
    title: "War Correspondent Captured at the Border Interrogation Camp",
    titleZh: "女战地记者边境审讯营",
    category: "强制凌辱",
    description: "越境采访时被扣押，记者证和录音笔被夺走，在帐篷的折叠铁床上遭军官强行侵犯并逼问情报来源",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, cinematic movie storyboard, photorealistic, 8k, shallow depth of field, a border interrogation camp tent, 女战地记者, a khaki press vest, pale shirt, cargo trousers and press badge, one adult man (the adult male camp commander), adult-only consensual non-consent dark roleplay movie still",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 闯入控制】成年女战地记者在边境审讯营帐篷被审讯营军官胁迫，越境采访时被扣押，记者证和录音笔被夺走，在帐篷的折叠铁床上遭军官强行侵犯并逼问情报来源；保持人物、场景与服装连续性", image_prompt: "Vertical wide establishing shot in a border interrogation camp tent, adult 女战地记者 wearing a khaki press vest, pale shirt, cargo trousers and press badge, the adult male camp commander blocking every exit and closing in" },
      { panel_number: 2, scene_description: "【第2镜 · 对峙压制】成年女战地记者在边境审讯营帐篷被审讯营军官胁迫，越境采访时被扣押，记者证和录音笔被夺走，在帐篷的折叠铁床上遭军官强行侵犯并逼问情报来源；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot, the adult woman 女战地记者 confronting the adult male camp commander in a border interrogation camp tent, tense power struggle as her wrists are seized" },
      { panel_number: 3, scene_description: "【第3镜 · 撕衣束缚】成年女战地记者在边境审讯营帐篷被审讯营军官胁迫，越境采访时被扣押，记者证和录音笔被夺走，在帐篷的折叠铁床上遭军官强行侵犯并逼问情报来源；保持人物、场景与服装连续性", image_prompt: "Vertical medium close shot, the adult woman's a khaki press vest, pale shirt, cargo trousers and press badge torn open in a border interrogation camp tent, the adult male camp commander restraining her, bare shoulders and torn fabric visible" },
      { panel_number: 4, scene_description: "【第4镜 · 强迫口交】成年女战地记者在边境审讯营帐篷被审讯营军官胁迫，越境采访时被扣押，记者证和录音笔被夺走，在帐篷的折叠铁床上遭军官强行侵犯并逼问情报来源；保持人物、场景与服装连续性", image_prompt: "Vertical low-angle medium shot, the adult woman forced to kneel in a border interrogation camp tent, oral sex with the adult man's erect penis entering her mouth, tears on her face" },
      { panel_number: 5, scene_description: "【第5镜 · 后入插入】成年女战地记者在边境审讯营帐篷被审讯营军官胁迫，越境采访时被扣押，记者证和录音笔被夺走，在帐篷的折叠铁床上遭军官强行侵犯并逼问情报来源；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot from behind, the adult woman bent forward on a support in a border interrogation camp tent, adult man taking her from behind in doggy style penetration, hands on her hips, buttocks toward camera" },
      { panel_number: 6, scene_description: "【第6镜 · 女上位+站立口交】成年女战地记者在边境审讯营帐篷被审讯营军官胁迫，越境采访时被扣押，记者证和录音笔被夺走，在帐篷的折叠铁床上遭军官强行侵犯并逼问情报来源；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot, naked adult woman riding an adult man lying down in cowgirl position in a border interrogation camp tent, second adult man standing beside her head, one hand on the back of her head and the other hand on his hip" },
      { panel_number: 7, scene_description: "【第7镜 · 双男轮番】成年女战地记者在边境审讯营帐篷被审讯营军官胁迫，越境采访时被扣押，记者证和录音笔被夺走，在帐篷的折叠铁床上遭军官强行侵犯并逼问情报来源；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot in a border interrogation camp tent, naked adult woman bent over and penetrated from behind in doggy style by the adult man, her buttocks fully toward camera" },
      { panel_number: 8, scene_description: "【第8镜 · 交合处特写】成年女战地记者在边境审讯营帐篷被审讯营军官胁迫，越境采访时被扣押，记者证和录音笔被夺走，在帐篷的折叠铁床上遭军官强行侵犯并逼问情报来源；保持人物、场景与服装连续性", image_prompt: "Vertical tight close-up at the sex junction, erect penis visibly entering the adult woman's vulva in a border interrogation camp tent, his hands gripping her hips and buttocks away from the shaft, faces out of frame" },
      { panel_number: 9, scene_description: "【第9镜 · 事后余波】成年女战地记者在边境审讯营帐篷被审讯营军官胁迫，越境采访时被扣押，记者证和录音笔被夺走，在帐篷的折叠铁床上遭军官强行侵犯并逼问情报来源；保持人物、场景与服装连续性", image_prompt: "Vertical final medium shot in a border interrogation camp tent, the adult woman collapsed and exhausted after the assault, the adult male camp commander leaving her behind, white semen visible on her skin, torn 卡其色记者马甲、浅色衬衫、工装裤与记者证 scattered nearby" },
    ]
  },
  {
    id: "career_tattoo_artist",
    title: "Tattoo Artist Targeted in Her Closed Parlor",
    titleZh: "女纹身师被仇家砸店报复",
    category: "强制凌辱",
    description: "打烊时仇家砸店闯入，把她按在纹身椅上，撕开围裙，在纹身机器和散落墨瓶之间遭强行侵犯",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, cinematic movie storyboard, photorealistic, 8k, shallow depth of field, a closed tattoo parlor, 女纹身师, a black tank top, tattoo apron and ripped jeans, one adult man (the adult male gang enforcer), adult-only consensual non-consent dark roleplay movie still",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 闯入控制】成年女纹身师在打烊的纹身店被前来寻仇的帮派成员胁迫，打烊时仇家砸店闯入，把她按在纹身椅上，撕开围裙，在纹身机器和散落墨瓶之间遭强行侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical wide establishing shot in a closed tattoo parlor, adult 女纹身师 wearing a black tank top, tattoo apron and ripped jeans, the adult male gang enforcer blocking every exit and closing in" },
      { panel_number: 2, scene_description: "【第2镜 · 对峙压制】成年女纹身师在打烊的纹身店被前来寻仇的帮派成员胁迫，打烊时仇家砸店闯入，把她按在纹身椅上，撕开围裙，在纹身机器和散落墨瓶之间遭强行侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot, the adult woman 女纹身师 confronting the adult male gang enforcer in a closed tattoo parlor, tense power struggle as her wrists are seized" },
      { panel_number: 3, scene_description: "【第3镜 · 撕衣束缚】成年女纹身师在打烊的纹身店被前来寻仇的帮派成员胁迫，打烊时仇家砸店闯入，把她按在纹身椅上，撕开围裙，在纹身机器和散落墨瓶之间遭强行侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical medium close shot, the adult woman's a black tank top, tattoo apron and ripped jeans torn open in a closed tattoo parlor, the adult male gang enforcer restraining her, bare shoulders and torn fabric visible" },
      { panel_number: 4, scene_description: "【第4镜 · 强迫口交】成年女纹身师在打烊的纹身店被前来寻仇的帮派成员胁迫，打烊时仇家砸店闯入，把她按在纹身椅上，撕开围裙，在纹身机器和散落墨瓶之间遭强行侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical low-angle medium shot, the adult woman forced to kneel in a closed tattoo parlor, oral sex with the adult man's erect penis entering her mouth, tears on her face" },
      { panel_number: 5, scene_description: "【第5镜 · 后入插入】成年女纹身师在打烊的纹身店被前来寻仇的帮派成员胁迫，打烊时仇家砸店闯入，把她按在纹身椅上，撕开围裙，在纹身机器和散落墨瓶之间遭强行侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot from behind, the adult woman bent forward on a support in a closed tattoo parlor, adult man taking her from behind in doggy style penetration, hands on her hips, buttocks toward camera" },
      { panel_number: 6, scene_description: "【第6镜 · 女上位+站立口交】成年女纹身师在打烊的纹身店被前来寻仇的帮派成员胁迫，打烊时仇家砸店闯入，把她按在纹身椅上，撕开围裙，在纹身机器和散落墨瓶之间遭强行侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot, naked adult woman riding an adult man lying down in cowgirl position in a closed tattoo parlor, second adult man standing beside her head, one hand on the back of her head and the other hand on his hip" },
      { panel_number: 7, scene_description: "【第7镜 · 双男轮番】成年女纹身师在打烊的纹身店被前来寻仇的帮派成员胁迫，打烊时仇家砸店闯入，把她按在纹身椅上，撕开围裙，在纹身机器和散落墨瓶之间遭强行侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot in a closed tattoo parlor, naked adult woman bent over and penetrated from behind in doggy style by the adult man, her buttocks fully toward camera" },
      { panel_number: 8, scene_description: "【第8镜 · 交合处特写】成年女纹身师在打烊的纹身店被前来寻仇的帮派成员胁迫，打烊时仇家砸店闯入，把她按在纹身椅上，撕开围裙，在纹身机器和散落墨瓶之间遭强行侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical tight close-up at the sex junction, erect penis visibly entering the adult woman's vulva in a closed tattoo parlor, his hands gripping her hips and buttocks away from the shaft, faces out of frame" },
      { panel_number: 9, scene_description: "【第9镜 · 事后余波】成年女纹身师在打烊的纹身店被前来寻仇的帮派成员胁迫，打烊时仇家砸店闯入，把她按在纹身椅上，撕开围裙，在纹身机器和散落墨瓶之间遭强行侵犯；保持人物、场景与服装连续性", image_prompt: "Vertical final medium shot in a closed tattoo parlor, the adult woman collapsed and exhausted after the assault, the adult male gang enforcer leaving her behind, white semen visible on her skin, torn 黑色背心、纹身围裙、破洞牛仔裤 scattered nearby" },
    ]
  },
  {
    id: "career_model_fake_director",
    title: "Model Drugged by a Fake Director in the Fitting Room",
    titleZh: "女模特试衣间假导演迷奸",
    category: "强制凌辱",
    description: "试镜时喝下掺药的饮料，意识模糊中被假导演拖进试衣间，礼服被扯下，在长凳上遭侵犯并被迫对着镜头说台词",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, cinematic movie storyboard, photorealistic, 8k, shallow depth of field, a fashion show fitting room, 女模特, a silver slip gown, sheer shawl and high heels, one adult man (the adult male fake casting director), adult-only consensual non-consent dark roleplay movie still",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 闯入控制】成年女模特在时装秀试衣间被假导演胁迫，试镜时喝下掺药的饮料，意识模糊中被假导演拖进试衣间，礼服被扯下，在长凳上遭侵犯并被迫对着镜头说台词；保持人物、场景与服装连续性", image_prompt: "Vertical wide establishing shot in a fashion show fitting room, adult 女模特 wearing a silver slip gown, sheer shawl and high heels, the adult male fake casting director blocking every exit and closing in" },
      { panel_number: 2, scene_description: "【第2镜 · 对峙压制】成年女模特在时装秀试衣间被假导演胁迫，试镜时喝下掺药的饮料，意识模糊中被假导演拖进试衣间，礼服被扯下，在长凳上遭侵犯并被迫对着镜头说台词；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot, the adult woman 女模特 confronting the adult male fake casting director in a fashion show fitting room, tense power struggle as her wrists are seized" },
      { panel_number: 3, scene_description: "【第3镜 · 撕衣束缚】成年女模特在时装秀试衣间被假导演胁迫，试镜时喝下掺药的饮料，意识模糊中被假导演拖进试衣间，礼服被扯下，在长凳上遭侵犯并被迫对着镜头说台词；保持人物、场景与服装连续性", image_prompt: "Vertical medium close shot, the adult woman's a silver slip gown, sheer shawl and high heels torn open in a fashion show fitting room, the adult male fake casting director restraining her, bare shoulders and torn fabric visible" },
      { panel_number: 4, scene_description: "【第4镜 · 强迫口交】成年女模特在时装秀试衣间被假导演胁迫，试镜时喝下掺药的饮料，意识模糊中被假导演拖进试衣间，礼服被扯下，在长凳上遭侵犯并被迫对着镜头说台词；保持人物、场景与服装连续性", image_prompt: "Vertical low-angle medium shot, the adult woman forced to kneel in a fashion show fitting room, oral sex with the adult man's erect penis entering her mouth, tears on her face" },
      { panel_number: 5, scene_description: "【第5镜 · 后入插入】成年女模特在时装秀试衣间被假导演胁迫，试镜时喝下掺药的饮料，意识模糊中被假导演拖进试衣间，礼服被扯下，在长凳上遭侵犯并被迫对着镜头说台词；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot from behind, the adult woman bent forward on a support in a fashion show fitting room, adult man taking her from behind in doggy style penetration, hands on her hips, buttocks toward camera" },
      { panel_number: 6, scene_description: "【第6镜 · 女上位+站立口交】成年女模特在时装秀试衣间被假导演胁迫，试镜时喝下掺药的饮料，意识模糊中被假导演拖进试衣间，礼服被扯下，在长凳上遭侵犯并被迫对着镜头说台词；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot, naked adult woman riding an adult man lying down in cowgirl position in a fashion show fitting room, second adult man standing beside her head, one hand on the back of her head and the other hand on his hip" },
      { panel_number: 7, scene_description: "【第7镜 · 双男轮番】成年女模特在时装秀试衣间被假导演胁迫，试镜时喝下掺药的饮料，意识模糊中被假导演拖进试衣间，礼服被扯下，在长凳上遭侵犯并被迫对着镜头说台词；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot in a fashion show fitting room, naked adult woman bent over and penetrated from behind in doggy style by the adult man, her buttocks fully toward camera" },
      { panel_number: 8, scene_description: "【第8镜 · 交合处特写】成年女模特在时装秀试衣间被假导演胁迫，试镜时喝下掺药的饮料，意识模糊中被假导演拖进试衣间，礼服被扯下，在长凳上遭侵犯并被迫对着镜头说台词；保持人物、场景与服装连续性", image_prompt: "Vertical tight close-up at the sex junction, erect penis visibly entering the adult woman's vulva in a fashion show fitting room, his hands gripping her hips and buttocks away from the shaft, faces out of frame" },
      { panel_number: 9, scene_description: "【第9镜 · 事后余波】成年女模特在时装秀试衣间被假导演胁迫，试镜时喝下掺药的饮料，意识模糊中被假导演拖进试衣间，礼服被扯下，在长凳上遭侵犯并被迫对着镜头说台词；保持人物、场景与服装连续性", image_prompt: "Vertical final medium shot in a fashion show fitting room, the adult woman collapsed and exhausted after the assault, the adult male fake casting director leaving her behind, white semen visible on her skin, torn 银色吊带礼服、薄纱披肩与高跟鞋 scattered nearby" },
    ]
  },
  {
    id: "career_pharmacist_lab",
    title: "Pharmacist Tested in the Locked Laboratory",
    titleZh: "女药剂师实验室试药调教",
    category: "强制凌辱",
    description: "整理试药记录时发现造假，被贩子反锁在实验室，逼服实验药后按在不锈钢实验台上剥去白大褂侵犯，并逼她记录药效",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, cinematic movie storyboard, photorealistic, 8k, shallow depth of field, a locked pharmaceutical laboratory, 女药剂师, a white lab coat, pale blouse, black skirt and glasses, one adult man (the adult male drug dealer), adult-only consensual non-consent dark roleplay movie still",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 闯入控制】成年女药剂师在反锁的药学实验室被药物贩子胁迫，整理试药记录时发现造假，被贩子反锁在实验室，逼服实验药后按在不锈钢实验台上剥去白大褂侵犯，并逼她记录药效；保持人物、场景与服装连续性", image_prompt: "Vertical wide establishing shot in a locked pharmaceutical laboratory, adult 女药剂师 wearing a white lab coat, pale blouse, black skirt and glasses, the adult male drug dealer blocking every exit and closing in" },
      { panel_number: 2, scene_description: "【第2镜 · 对峙压制】成年女药剂师在反锁的药学实验室被药物贩子胁迫，整理试药记录时发现造假，被贩子反锁在实验室，逼服实验药后按在不锈钢实验台上剥去白大褂侵犯，并逼她记录药效；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot, the adult woman 女药剂师 confronting the adult male drug dealer in a locked pharmaceutical laboratory, tense power struggle as her wrists are seized" },
      { panel_number: 3, scene_description: "【第3镜 · 撕衣束缚】成年女药剂师在反锁的药学实验室被药物贩子胁迫，整理试药记录时发现造假，被贩子反锁在实验室，逼服实验药后按在不锈钢实验台上剥去白大褂侵犯，并逼她记录药效；保持人物、场景与服装连续性", image_prompt: "Vertical medium close shot, the adult woman's a white lab coat, pale blouse, black skirt and glasses torn open in a locked pharmaceutical laboratory, the adult male drug dealer restraining her, bare shoulders and torn fabric visible" },
      { panel_number: 4, scene_description: "【第4镜 · 强迫口交】成年女药剂师在反锁的药学实验室被药物贩子胁迫，整理试药记录时发现造假，被贩子反锁在实验室，逼服实验药后按在不锈钢实验台上剥去白大褂侵犯，并逼她记录药效；保持人物、场景与服装连续性", image_prompt: "Vertical low-angle medium shot, the adult woman forced to kneel in a locked pharmaceutical laboratory, oral sex with the adult man's erect penis entering her mouth, tears on her face" },
      { panel_number: 5, scene_description: "【第5镜 · 后入插入】成年女药剂师在反锁的药学实验室被药物贩子胁迫，整理试药记录时发现造假，被贩子反锁在实验室，逼服实验药后按在不锈钢实验台上剥去白大褂侵犯，并逼她记录药效；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot from behind, the adult woman bent forward on a support in a locked pharmaceutical laboratory, adult man taking her from behind in doggy style penetration, hands on her hips, buttocks toward camera" },
      { panel_number: 6, scene_description: "【第6镜 · 女上位+站立口交】成年女药剂师在反锁的药学实验室被药物贩子胁迫，整理试药记录时发现造假，被贩子反锁在实验室，逼服实验药后按在不锈钢实验台上剥去白大褂侵犯，并逼她记录药效；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot, naked adult woman riding an adult man lying down in cowgirl position in a locked pharmaceutical laboratory, second adult man standing beside her head, one hand on the back of her head and the other hand on his hip" },
      { panel_number: 7, scene_description: "【第7镜 · 双男轮番】成年女药剂师在反锁的药学实验室被药物贩子胁迫，整理试药记录时发现造假，被贩子反锁在实验室，逼服实验药后按在不锈钢实验台上剥去白大褂侵犯，并逼她记录药效；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot in a locked pharmaceutical laboratory, naked adult woman bent over and penetrated from behind in doggy style by the adult man, her buttocks fully toward camera" },
      { panel_number: 8, scene_description: "【第8镜 · 交合处特写】成年女药剂师在反锁的药学实验室被药物贩子胁迫，整理试药记录时发现造假，被贩子反锁在实验室，逼服实验药后按在不锈钢实验台上剥去白大褂侵犯，并逼她记录药效；保持人物、场景与服装连续性", image_prompt: "Vertical tight close-up at the sex junction, erect penis visibly entering the adult woman's vulva in a locked pharmaceutical laboratory, his hands gripping her hips and buttocks away from the shaft, faces out of frame" },
      { panel_number: 9, scene_description: "【第9镜 · 事后余波】成年女药剂师在反锁的药学实验室被药物贩子胁迫，整理试药记录时发现造假，被贩子反锁在实验室，逼服实验药后按在不锈钢实验台上剥去白大褂侵犯，并逼她记录药效；保持人物、场景与服装连续性", image_prompt: "Vertical final medium shot in a locked pharmaceutical laboratory, the adult woman collapsed and exhausted after the assault, the adult male drug dealer leaving her behind, white semen visible on her skin, torn 白色实验服、浅色衬衣、黑色半裙与眼镜 scattered nearby" },
    ]
  },
  {
    id: "career_tamer_cage",
    title: "Tamer Locked in the Circus Cage",
    titleZh: "女驯兽师马戏团铁笼囚调",
    category: "强制凌辱",
    description: "演出后被班主翻脸锁进铁笼，项圈套上脖颈，皮鞭抽开紧身衣，在稻草垫上遭侵犯并被逼学犬服从",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, cinematic movie storyboard, photorealistic, 8k, shallow depth of field, a circus cage behind the big top, 女驯兽师, a black circus bodysuit, tall boots and a leather corset, one adult man (the adult male circus owner), adult-only consensual non-consent dark roleplay movie still",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 闯入控制】成年女驯兽师在马戏团大帐篷后的铁笼被马戏团班主胁迫，演出后被班主翻脸锁进铁笼，项圈套上脖颈，皮鞭抽开紧身衣，在稻草垫上遭侵犯并被逼学犬服从；保持人物、场景与服装连续性", image_prompt: "Vertical wide establishing shot in a circus cage behind the big top, adult 女驯兽师 wearing a black circus bodysuit, tall boots and a leather corset, the adult male circus owner blocking every exit and closing in" },
      { panel_number: 2, scene_description: "【第2镜 · 对峙压制】成年女驯兽师在马戏团大帐篷后的铁笼被马戏团班主胁迫，演出后被班主翻脸锁进铁笼，项圈套上脖颈，皮鞭抽开紧身衣，在稻草垫上遭侵犯并被逼学犬服从；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot, the adult woman 女驯兽师 confronting the adult male circus owner in a circus cage behind the big top, tense power struggle as her wrists are seized" },
      { panel_number: 3, scene_description: "【第3镜 · 撕衣束缚】成年女驯兽师在马戏团大帐篷后的铁笼被马戏团班主胁迫，演出后被班主翻脸锁进铁笼，项圈套上脖颈，皮鞭抽开紧身衣，在稻草垫上遭侵犯并被逼学犬服从；保持人物、场景与服装连续性", image_prompt: "Vertical medium close shot, the adult woman's a black circus bodysuit, tall boots and a leather corset torn open in a circus cage behind the big top, the adult male circus owner restraining her, bare shoulders and torn fabric visible" },
      { panel_number: 4, scene_description: "【第4镜 · 强迫口交】成年女驯兽师在马戏团大帐篷后的铁笼被马戏团班主胁迫，演出后被班主翻脸锁进铁笼，项圈套上脖颈，皮鞭抽开紧身衣，在稻草垫上遭侵犯并被逼学犬服从；保持人物、场景与服装连续性", image_prompt: "Vertical low-angle medium shot, the adult woman forced to kneel in a circus cage behind the big top, oral sex with the adult man's erect penis entering her mouth, tears on her face" },
      { panel_number: 5, scene_description: "【第5镜 · 后入插入】成年女驯兽师在马戏团大帐篷后的铁笼被马戏团班主胁迫，演出后被班主翻脸锁进铁笼，项圈套上脖颈，皮鞭抽开紧身衣，在稻草垫上遭侵犯并被逼学犬服从；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot from behind, the adult woman bent forward on a support in a circus cage behind the big top, adult man taking her from behind in doggy style penetration, hands on her hips, buttocks toward camera" },
      { panel_number: 6, scene_description: "【第6镜 · 女上位+站立口交】成年女驯兽师在马戏团大帐篷后的铁笼被马戏团班主胁迫，演出后被班主翻脸锁进铁笼，项圈套上脖颈，皮鞭抽开紧身衣，在稻草垫上遭侵犯并被逼学犬服从；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot, naked adult woman riding an adult man lying down in cowgirl position in a circus cage behind the big top, second adult man standing beside her head, one hand on the back of her head and the other hand on his hip" },
      { panel_number: 7, scene_description: "【第7镜 · 双男轮番】成年女驯兽师在马戏团大帐篷后的铁笼被马戏团班主胁迫，演出后被班主翻脸锁进铁笼，项圈套上脖颈，皮鞭抽开紧身衣，在稻草垫上遭侵犯并被逼学犬服从；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot in a circus cage behind the big top, naked adult woman bent over and penetrated from behind in doggy style by the adult man, her buttocks fully toward camera" },
      { panel_number: 8, scene_description: "【第8镜 · 交合处特写】成年女驯兽师在马戏团大帐篷后的铁笼被马戏团班主胁迫，演出后被班主翻脸锁进铁笼，项圈套上脖颈，皮鞭抽开紧身衣，在稻草垫上遭侵犯并被逼学犬服从；保持人物、场景与服装连续性", image_prompt: "Vertical tight close-up at the sex junction, erect penis visibly entering the adult woman's vulva in a circus cage behind the big top, his hands gripping her hips and buttocks away from the shaft, faces out of frame" },
      { panel_number: 9, scene_description: "【第9镜 · 事后余波】成年女驯兽师在马戏团大帐篷后的铁笼被马戏团班主胁迫，演出后被班主翻脸锁进铁笼，项圈套上脖颈，皮鞭抽开紧身衣，在稻草垫上遭侵犯并被逼学犬服从；保持人物、场景与服装连续性", image_prompt: "Vertical final medium shot in a circus cage behind the big top, the adult woman collapsed and exhausted after the assault, the adult male circus owner leaving her behind, white semen visible on her skin, torn 黑色马戏紧身衣、长靴与皮质束腰 scattered nearby" },
    ]
  },
  {
    id: "career_hacker_server",
    title: "Hacker Cornered in the Server Room",
    titleZh: "女黑客机房断网反制",
    category: "强制凌辱",
    description: "断网反击成功后遭对方带人破门，便携电脑被踩碎，在服务器机架上遭强行压制与侵犯，并被逼交出密钥",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, cinematic movie storyboard, photorealistic, 8k, shallow depth of field, a server room in a data center, 女黑客, a black hoodie, shorts, thigh-high socks and a laptop, one adult man (the adult male cybercrime boss), adult-only consensual non-consent dark roleplay movie still",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 闯入控制】成年女黑客在数据中心机房被网络犯罪头目胁迫，断网反击成功后遭对方带人破门，便携电脑被踩碎，在服务器机架上遭强行压制与侵犯，并被逼交出密钥；保持人物、场景与服装连续性", image_prompt: "Vertical wide establishing shot in a server room in a data center, adult 女黑客 wearing a black hoodie, shorts, thigh-high socks and a laptop, the adult male cybercrime boss blocking every exit and closing in" },
      { panel_number: 2, scene_description: "【第2镜 · 对峙压制】成年女黑客在数据中心机房被网络犯罪头目胁迫，断网反击成功后遭对方带人破门，便携电脑被踩碎，在服务器机架上遭强行压制与侵犯，并被逼交出密钥；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot, the adult woman 女黑客 confronting the adult male cybercrime boss in a server room in a data center, tense power struggle as her wrists are seized" },
      { panel_number: 3, scene_description: "【第3镜 · 撕衣束缚】成年女黑客在数据中心机房被网络犯罪头目胁迫，断网反击成功后遭对方带人破门，便携电脑被踩碎，在服务器机架上遭强行压制与侵犯，并被逼交出密钥；保持人物、场景与服装连续性", image_prompt: "Vertical medium close shot, the adult woman's a black hoodie, shorts, thigh-high socks and a laptop torn open in a server room in a data center, the adult male cybercrime boss restraining her, bare shoulders and torn fabric visible" },
      { panel_number: 4, scene_description: "【第4镜 · 强迫口交】成年女黑客在数据中心机房被网络犯罪头目胁迫，断网反击成功后遭对方带人破门，便携电脑被踩碎，在服务器机架上遭强行压制与侵犯，并被逼交出密钥；保持人物、场景与服装连续性", image_prompt: "Vertical low-angle medium shot, the adult woman forced to kneel in a server room in a data center, oral sex with the adult man's erect penis entering her mouth, tears on her face" },
      { panel_number: 5, scene_description: "【第5镜 · 后入插入】成年女黑客在数据中心机房被网络犯罪头目胁迫，断网反击成功后遭对方带人破门，便携电脑被踩碎，在服务器机架上遭强行压制与侵犯，并被逼交出密钥；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot from behind, the adult woman bent forward on a support in a server room in a data center, adult man taking her from behind in doggy style penetration, hands on her hips, buttocks toward camera" },
      { panel_number: 6, scene_description: "【第6镜 · 女上位+站立口交】成年女黑客在数据中心机房被网络犯罪头目胁迫，断网反击成功后遭对方带人破门，便携电脑被踩碎，在服务器机架上遭强行压制与侵犯，并被逼交出密钥；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot, naked adult woman riding an adult man lying down in cowgirl position in a server room in a data center, second adult man standing beside her head, one hand on the back of her head and the other hand on his hip" },
      { panel_number: 7, scene_description: "【第7镜 · 双男轮番】成年女黑客在数据中心机房被网络犯罪头目胁迫，断网反击成功后遭对方带人破门，便携电脑被踩碎，在服务器机架上遭强行压制与侵犯，并被逼交出密钥；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot in a server room in a data center, naked adult woman bent over and penetrated from behind in doggy style by the adult man, her buttocks fully toward camera" },
      { panel_number: 8, scene_description: "【第8镜 · 交合处特写】成年女黑客在数据中心机房被网络犯罪头目胁迫，断网反击成功后遭对方带人破门，便携电脑被踩碎，在服务器机架上遭强行压制与侵犯，并被逼交出密钥；保持人物、场景与服装连续性", image_prompt: "Vertical tight close-up at the sex junction, erect penis visibly entering the adult woman's vulva in a server room in a data center, his hands gripping her hips and buttocks away from the shaft, faces out of frame" },
      { panel_number: 9, scene_description: "【第9镜 · 事后余波】成年女黑客在数据中心机房被网络犯罪头目胁迫，断网反击成功后遭对方带人破门，便携电脑被踩碎，在服务器机架上遭强行压制与侵犯，并被逼交出密钥；保持人物、场景与服装连续性", image_prompt: "Vertical final medium shot in a server room in a data center, the adult woman collapsed and exhausted after the assault, the adult male cybercrime boss leaving her behind, white semen visible on her skin, torn 黑色连帽卫衣、短裤、过膝袜与便携电脑 scattered nearby" },
    ]
  },
  {
    id: "career_negotiator_hotel",
    title: "Negotiator Outmaneuvered in an Abandoned Hotel",
    titleZh: "女谈判专家人质交换反被扣",
    category: "强制凌辱",
    description: "人质交换是个陷阱，谈判专家被缴械扣留在废弃会议室，被迫趴在长桌上遭头目侵犯，并被逼对镜头谈判认输",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, cinematic movie storyboard, photorealistic, 8k, shallow depth of field, an abandoned hotel meeting room, 女谈判专家, a grey tailored skirt suit, white blouse and stockings, one adult man (the adult male kidnap ringleader), adult-only consensual non-consent dark roleplay movie still",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 闯入控制】成年女谈判专家在废弃酒店会议室被绑架头目胁迫，人质交换是个陷阱，谈判专家被缴械扣留在废弃会议室，被迫趴在长桌上遭头目侵犯，并被逼对镜头谈判认输；保持人物、场景与服装连续性", image_prompt: "Vertical wide establishing shot in an abandoned hotel meeting room, adult 女谈判专家 wearing a grey tailored skirt suit, white blouse and stockings, the adult male kidnap ringleader blocking every exit and closing in" },
      { panel_number: 2, scene_description: "【第2镜 · 对峙压制】成年女谈判专家在废弃酒店会议室被绑架头目胁迫，人质交换是个陷阱，谈判专家被缴械扣留在废弃会议室，被迫趴在长桌上遭头目侵犯，并被逼对镜头谈判认输；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot, the adult woman 女谈判专家 confronting the adult male kidnap ringleader in an abandoned hotel meeting room, tense power struggle as her wrists are seized" },
      { panel_number: 3, scene_description: "【第3镜 · 撕衣束缚】成年女谈判专家在废弃酒店会议室被绑架头目胁迫，人质交换是个陷阱，谈判专家被缴械扣留在废弃会议室，被迫趴在长桌上遭头目侵犯，并被逼对镜头谈判认输；保持人物、场景与服装连续性", image_prompt: "Vertical medium close shot, the adult woman's a grey tailored skirt suit, white blouse and stockings torn open in an abandoned hotel meeting room, the adult male kidnap ringleader restraining her, bare shoulders and torn fabric visible" },
      { panel_number: 4, scene_description: "【第4镜 · 强迫口交】成年女谈判专家在废弃酒店会议室被绑架头目胁迫，人质交换是个陷阱，谈判专家被缴械扣留在废弃会议室，被迫趴在长桌上遭头目侵犯，并被逼对镜头谈判认输；保持人物、场景与服装连续性", image_prompt: "Vertical low-angle medium shot, the adult woman forced to kneel in an abandoned hotel meeting room, oral sex with the adult man's erect penis entering her mouth, tears on her face" },
      { panel_number: 5, scene_description: "【第5镜 · 后入插入】成年女谈判专家在废弃酒店会议室被绑架头目胁迫，人质交换是个陷阱，谈判专家被缴械扣留在废弃会议室，被迫趴在长桌上遭头目侵犯，并被逼对镜头谈判认输；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot from behind, the adult woman bent forward on a support in an abandoned hotel meeting room, adult man taking her from behind in doggy style penetration, hands on her hips, buttocks toward camera" },
      { panel_number: 6, scene_description: "【第6镜 · 女上位+站立口交】成年女谈判专家在废弃酒店会议室被绑架头目胁迫，人质交换是个陷阱，谈判专家被缴械扣留在废弃会议室，被迫趴在长桌上遭头目侵犯，并被逼对镜头谈判认输；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot, naked adult woman riding an adult man lying down in cowgirl position in an abandoned hotel meeting room, second adult man standing beside her head, one hand on the back of her head and the other hand on his hip" },
      { panel_number: 7, scene_description: "【第7镜 · 双男轮番】成年女谈判专家在废弃酒店会议室被绑架头目胁迫，人质交换是个陷阱，谈判专家被缴械扣留在废弃会议室，被迫趴在长桌上遭头目侵犯，并被逼对镜头谈判认输；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot in an abandoned hotel meeting room, naked adult woman bent over and penetrated from behind in doggy style by the adult man, her buttocks fully toward camera" },
      { panel_number: 8, scene_description: "【第8镜 · 交合处特写】成年女谈判专家在废弃酒店会议室被绑架头目胁迫，人质交换是个陷阱，谈判专家被缴械扣留在废弃会议室，被迫趴在长桌上遭头目侵犯，并被逼对镜头谈判认输；保持人物、场景与服装连续性", image_prompt: "Vertical tight close-up at the sex junction, erect penis visibly entering the adult woman's vulva in an abandoned hotel meeting room, his hands gripping her hips and buttocks away from the shaft, faces out of frame" },
      { panel_number: 9, scene_description: "【第9镜 · 事后余波】成年女谈判专家在废弃酒店会议室被绑架头目胁迫，人质交换是个陷阱，谈判专家被缴械扣留在废弃会议室，被迫趴在长桌上遭头目侵犯，并被逼对镜头谈判认输；保持人物、场景与服装连续性", image_prompt: "Vertical final medium shot in an abandoned hotel meeting room, the adult woman collapsed and exhausted after the assault, the adult male kidnap ringleader leaving her behind, white semen visible on her skin, torn 灰色职业套裙、白衬衫与丝袜 scattered nearby" },
    ]
  },
  {
    id: "career_diving_instructor",
    title: "Diving Instructor Trapped in the Shipwreck Cabin",
    titleZh: "女潜水教练沉船残骸被围困",
    category: "强制凌辱",
    description: "带学员探沉船时遭盗捞团伙围困，备用气瓶被夺，湿衣被割开，在倾斜的船舱里遭头目侵犯并以此胁迫",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, cinematic movie storyboard, photorealistic, 8k, shallow depth of field, a sunken shipwreck cabin underwater, 女潜水教练, a black wetsuit unzipped to the chest, diving mask and air hose, one adult man (the adult male salvage crew leader), adult-only consensual non-consent dark roleplay movie still",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 闯入控制】成年女潜水教练在海底沉船残骸船舱被盗捞团伙头目胁迫，带学员探沉船时遭盗捞团伙围困，备用气瓶被夺，湿衣被割开，在倾斜的船舱里遭头目侵犯并以此胁迫；保持人物、场景与服装连续性", image_prompt: "Vertical wide establishing shot in a sunken shipwreck cabin underwater, adult 女潜水教练 wearing a black wetsuit unzipped to the chest, diving mask and air hose, the adult male salvage crew leader blocking every exit and closing in" },
      { panel_number: 2, scene_description: "【第2镜 · 对峙压制】成年女潜水教练在海底沉船残骸船舱被盗捞团伙头目胁迫，带学员探沉船时遭盗捞团伙围困，备用气瓶被夺，湿衣被割开，在倾斜的船舱里遭头目侵犯并以此胁迫；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot, the adult woman 女潜水教练 confronting the adult male salvage crew leader in a sunken shipwreck cabin underwater, tense power struggle as her wrists are seized" },
      { panel_number: 3, scene_description: "【第3镜 · 撕衣束缚】成年女潜水教练在海底沉船残骸船舱被盗捞团伙头目胁迫，带学员探沉船时遭盗捞团伙围困，备用气瓶被夺，湿衣被割开，在倾斜的船舱里遭头目侵犯并以此胁迫；保持人物、场景与服装连续性", image_prompt: "Vertical medium close shot, the adult woman's a black wetsuit unzipped to the chest, diving mask and air hose torn open in a sunken shipwreck cabin underwater, the adult male salvage crew leader restraining her, bare shoulders and torn fabric visible" },
      { panel_number: 4, scene_description: "【第4镜 · 强迫口交】成年女潜水教练在海底沉船残骸船舱被盗捞团伙头目胁迫，带学员探沉船时遭盗捞团伙围困，备用气瓶被夺，湿衣被割开，在倾斜的船舱里遭头目侵犯并以此胁迫；保持人物、场景与服装连续性", image_prompt: "Vertical low-angle medium shot, the adult woman forced to kneel in a sunken shipwreck cabin underwater, oral sex with the adult man's erect penis entering her mouth, tears on her face" },
      { panel_number: 5, scene_description: "【第5镜 · 后入插入】成年女潜水教练在海底沉船残骸船舱被盗捞团伙头目胁迫，带学员探沉船时遭盗捞团伙围困，备用气瓶被夺，湿衣被割开，在倾斜的船舱里遭头目侵犯并以此胁迫；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot from behind, the adult woman bent forward on a support in a sunken shipwreck cabin underwater, adult man taking her from behind in doggy style penetration, hands on her hips, buttocks toward camera" },
      { panel_number: 6, scene_description: "【第6镜 · 女上位+站立口交】成年女潜水教练在海底沉船残骸船舱被盗捞团伙头目胁迫，带学员探沉船时遭盗捞团伙围困，备用气瓶被夺，湿衣被割开，在倾斜的船舱里遭头目侵犯并以此胁迫；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot, naked adult woman riding an adult man lying down in cowgirl position in a sunken shipwreck cabin underwater, second adult man standing beside her head, one hand on the back of her head and the other hand on his hip" },
      { panel_number: 7, scene_description: "【第7镜 · 双男轮番】成年女潜水教练在海底沉船残骸船舱被盗捞团伙头目胁迫，带学员探沉船时遭盗捞团伙围困，备用气瓶被夺，湿衣被割开，在倾斜的船舱里遭头目侵犯并以此胁迫；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot in a sunken shipwreck cabin underwater, naked adult woman bent over and penetrated from behind in doggy style by the adult man, her buttocks fully toward camera" },
      { panel_number: 8, scene_description: "【第8镜 · 交合处特写】成年女潜水教练在海底沉船残骸船舱被盗捞团伙头目胁迫，带学员探沉船时遭盗捞团伙围困，备用气瓶被夺，湿衣被割开，在倾斜的船舱里遭头目侵犯并以此胁迫；保持人物、场景与服装连续性", image_prompt: "Vertical tight close-up at the sex junction, erect penis visibly entering the adult woman's vulva in a sunken shipwreck cabin underwater, his hands gripping her hips and buttocks away from the shaft, faces out of frame" },
      { panel_number: 9, scene_description: "【第9镜 · 事后余波】成年女潜水教练在海底沉船残骸船舱被盗捞团伙头目胁迫，带学员探沉船时遭盗捞团伙围困，备用气瓶被夺，湿衣被割开，在倾斜的船舱里遭头目侵犯并以此胁迫；保持人物、场景与服装连续性", image_prompt: "Vertical final medium shot in a sunken shipwreck cabin underwater, the adult woman collapsed and exhausted after the assault, the adult male salvage crew leader leaving her behind, white semen visible on her skin, torn 黑色潜水湿衣，拉链拉到胸口，携带潜水面镜 scattered nearby" },
    ]
  },
  {
    id: "career_racer_pit",
    title: "Race Driver Cornered at the Pit Garage",
    titleZh: "女赛车手维修站被对手围堵",
    category: "强制凌辱",
    description: "排位赛后被对手围堵在维修站，赛车服被扯到腰间，按在赛车引擎盖上侵犯，并被威胁退赛",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, cinematic movie storyboard, photorealistic, 8k, shallow depth of field, a desert race pit garage, 女赛车手, a red-and-black racing suit peeled to the waist over a white tank top, one adult man (the adult male rival team owner), adult-only consensual non-consent dark roleplay movie still",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 闯入控制】成年女赛车手在沙漠赛道维修站被对手车队老板胁迫，排位赛后被对手围堵在维修站，赛车服被扯到腰间，按在赛车引擎盖上侵犯，并被威胁退赛；保持人物、场景与服装连续性", image_prompt: "Vertical wide establishing shot in a desert race pit garage, adult 女赛车手 wearing a red-and-black racing suit peeled to the waist over a white tank top, the adult male rival team owner blocking every exit and closing in" },
      { panel_number: 2, scene_description: "【第2镜 · 对峙压制】成年女赛车手在沙漠赛道维修站被对手车队老板胁迫，排位赛后被对手围堵在维修站，赛车服被扯到腰间，按在赛车引擎盖上侵犯，并被威胁退赛；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot, the adult woman 女赛车手 confronting the adult male rival team owner in a desert race pit garage, tense power struggle as her wrists are seized" },
      { panel_number: 3, scene_description: "【第3镜 · 撕衣束缚】成年女赛车手在沙漠赛道维修站被对手车队老板胁迫，排位赛后被对手围堵在维修站，赛车服被扯到腰间，按在赛车引擎盖上侵犯，并被威胁退赛；保持人物、场景与服装连续性", image_prompt: "Vertical medium close shot, the adult woman's a red-and-black racing suit peeled to the waist over a white tank top torn open in a desert race pit garage, the adult male rival team owner restraining her, bare shoulders and torn fabric visible" },
      { panel_number: 4, scene_description: "【第4镜 · 强迫口交】成年女赛车手在沙漠赛道维修站被对手车队老板胁迫，排位赛后被对手围堵在维修站，赛车服被扯到腰间，按在赛车引擎盖上侵犯，并被威胁退赛；保持人物、场景与服装连续性", image_prompt: "Vertical low-angle medium shot, the adult woman forced to kneel in a desert race pit garage, oral sex with the adult man's erect penis entering her mouth, tears on her face" },
      { panel_number: 5, scene_description: "【第5镜 · 后入插入】成年女赛车手在沙漠赛道维修站被对手车队老板胁迫，排位赛后被对手围堵在维修站，赛车服被扯到腰间，按在赛车引擎盖上侵犯，并被威胁退赛；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot from behind, the adult woman bent forward on a support in a desert race pit garage, adult man taking her from behind in doggy style penetration, hands on her hips, buttocks toward camera" },
      { panel_number: 6, scene_description: "【第6镜 · 女上位+站立口交】成年女赛车手在沙漠赛道维修站被对手车队老板胁迫，排位赛后被对手围堵在维修站，赛车服被扯到腰间，按在赛车引擎盖上侵犯，并被威胁退赛；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot, naked adult woman riding an adult man lying down in cowgirl position in a desert race pit garage, second adult man standing beside her head, one hand on the back of her head and the other hand on his hip" },
      { panel_number: 7, scene_description: "【第7镜 · 双男轮番】成年女赛车手在沙漠赛道维修站被对手车队老板胁迫，排位赛后被对手围堵在维修站，赛车服被扯到腰间，按在赛车引擎盖上侵犯，并被威胁退赛；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot in a desert race pit garage, naked adult woman bent over and penetrated from behind in doggy style by the adult man, her buttocks fully toward camera" },
      { panel_number: 8, scene_description: "【第8镜 · 交合处特写】成年女赛车手在沙漠赛道维修站被对手车队老板胁迫，排位赛后被对手围堵在维修站，赛车服被扯到腰间，按在赛车引擎盖上侵犯，并被威胁退赛；保持人物、场景与服装连续性", image_prompt: "Vertical tight close-up at the sex junction, erect penis visibly entering the adult woman's vulva in a desert race pit garage, his hands gripping her hips and buttocks away from the shaft, faces out of frame" },
      { panel_number: 9, scene_description: "【第9镜 · 事后余波】成年女赛车手在沙漠赛道维修站被对手车队老板胁迫，排位赛后被对手围堵在维修站，赛车服被扯到腰间，按在赛车引擎盖上侵犯，并被威胁退赛；保持人物、场景与服装连续性", image_prompt: "Vertical final medium shot in a desert race pit garage, the adult woman collapsed and exhausted after the assault, the adult male rival team owner leaving her behind, white semen visible on her skin, torn 红黑赛车服，上身脱到腰间，白色背心 scattered nearby" },
    ]
  },
  {
    id: "career_tutor_study",
    title: "Tutor Coerced in the Wealthy Family Study",
    titleZh: "女家教被权势家长下药胁迫",
    category: "强制凌辱",
    description: "补课后被家长递上掺药的茶，头晕后被按在书桌上，眼镜滑落，在书房沙发上遭侵犯，并被薪资合同威胁",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, cinematic movie storyboard, photorealistic, 8k, shallow depth of field, a wealthy family's private study, 女家教, a beige cardigan, white blouse, plaid skirt and glasses, one adult man (the adult male wealthy parent), adult-only consensual non-consent dark roleplay movie still",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 闯入控制】成年女家教在富豪别墅书房被权势家长胁迫，补课后被家长递上掺药的茶，头晕后被按在书桌上，眼镜滑落，在书房沙发上遭侵犯，并被薪资合同威胁；保持人物、场景与服装连续性", image_prompt: "Vertical wide establishing shot in a wealthy family's private study, adult 女家教 wearing a beige cardigan, white blouse, plaid skirt and glasses, the adult male wealthy parent blocking every exit and closing in" },
      { panel_number: 2, scene_description: "【第2镜 · 对峙压制】成年女家教在富豪别墅书房被权势家长胁迫，补课后被家长递上掺药的茶，头晕后被按在书桌上，眼镜滑落，在书房沙发上遭侵犯，并被薪资合同威胁；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot, the adult woman 女家教 confronting the adult male wealthy parent in a wealthy family's private study, tense power struggle as her wrists are seized" },
      { panel_number: 3, scene_description: "【第3镜 · 撕衣束缚】成年女家教在富豪别墅书房被权势家长胁迫，补课后被家长递上掺药的茶，头晕后被按在书桌上，眼镜滑落，在书房沙发上遭侵犯，并被薪资合同威胁；保持人物、场景与服装连续性", image_prompt: "Vertical medium close shot, the adult woman's a beige cardigan, white blouse, plaid skirt and glasses torn open in a wealthy family's private study, the adult male wealthy parent restraining her, bare shoulders and torn fabric visible" },
      { panel_number: 4, scene_description: "【第4镜 · 强迫口交】成年女家教在富豪别墅书房被权势家长胁迫，补课后被家长递上掺药的茶，头晕后被按在书桌上，眼镜滑落，在书房沙发上遭侵犯，并被薪资合同威胁；保持人物、场景与服装连续性", image_prompt: "Vertical low-angle medium shot, the adult woman forced to kneel in a wealthy family's private study, oral sex with the adult man's erect penis entering her mouth, tears on her face" },
      { panel_number: 5, scene_description: "【第5镜 · 后入插入】成年女家教在富豪别墅书房被权势家长胁迫，补课后被家长递上掺药的茶，头晕后被按在书桌上，眼镜滑落，在书房沙发上遭侵犯，并被薪资合同威胁；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot from behind, the adult woman bent forward on a support in a wealthy family's private study, adult man taking her from behind in doggy style penetration, hands on her hips, buttocks toward camera" },
      { panel_number: 6, scene_description: "【第6镜 · 女上位+站立口交】成年女家教在富豪别墅书房被权势家长胁迫，补课后被家长递上掺药的茶，头晕后被按在书桌上，眼镜滑落，在书房沙发上遭侵犯，并被薪资合同威胁；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot, naked adult woman riding an adult man lying down in cowgirl position in a wealthy family's private study, second adult man standing beside her head, one hand on the back of her head and the other hand on his hip" },
      { panel_number: 7, scene_description: "【第7镜 · 双男轮番】成年女家教在富豪别墅书房被权势家长胁迫，补课后被家长递上掺药的茶，头晕后被按在书桌上，眼镜滑落，在书房沙发上遭侵犯，并被薪资合同威胁；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot in a wealthy family's private study, naked adult woman bent over and penetrated from behind in doggy style by the adult man, her buttocks fully toward camera" },
      { panel_number: 8, scene_description: "【第8镜 · 交合处特写】成年女家教在富豪别墅书房被权势家长胁迫，补课后被家长递上掺药的茶，头晕后被按在书桌上，眼镜滑落，在书房沙发上遭侵犯，并被薪资合同威胁；保持人物、场景与服装连续性", image_prompt: "Vertical tight close-up at the sex junction, erect penis visibly entering the adult woman's vulva in a wealthy family's private study, his hands gripping her hips and buttocks away from the shaft, faces out of frame" },
      { panel_number: 9, scene_description: "【第9镜 · 事后余波】成年女家教在富豪别墅书房被权势家长胁迫，补课后被家长递上掺药的茶，头晕后被按在书桌上，眼镜滑落，在书房沙发上遭侵犯，并被薪资合同威胁；保持人物、场景与服装连续性", image_prompt: "Vertical final medium shot in a wealthy family's private study, the adult woman collapsed and exhausted after the assault, the adult male wealthy parent leaving her behind, white semen visible on her skin, torn 米色针织开衫、白衬衫、格纹半裙与眼镜 scattered nearby" },
    ]
  },
  {
    id: "career_first_mate_hold",
    title: "First Mate Betrayed in the Freighter Hold",
    titleZh: "女大副货轮叛变被囚轮辱",
    category: "强制凌辱",
    description: "货轮航行中遭叛变，大副被夺枪关进货舱，制服被撕开，在木箱上遭头目侵犯并被逼在航海日志上签字",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, cinematic movie storyboard, photorealistic, 8k, shallow depth of field, the cargo hold of a freighter, 女大副, a white naval officer uniform with epaulettes, navy skirt and stockings, one adult man (the adult male mutineer ringleader), adult-only consensual non-consent dark roleplay movie still",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 闯入控制】成年女大副在货轮货舱被叛变船员头目胁迫，货轮航行中遭叛变，大副被夺枪关进货舱，制服被撕开，在木箱上遭头目侵犯并被逼在航海日志上签字；保持人物、场景与服装连续性", image_prompt: "Vertical wide establishing shot in the cargo hold of a freighter, adult 女大副 wearing a white naval officer uniform with epaulettes, navy skirt and stockings, the adult male mutineer ringleader blocking every exit and closing in" },
      { panel_number: 2, scene_description: "【第2镜 · 对峙压制】成年女大副在货轮货舱被叛变船员头目胁迫，货轮航行中遭叛变，大副被夺枪关进货舱，制服被撕开，在木箱上遭头目侵犯并被逼在航海日志上签字；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot, the adult woman 女大副 confronting the adult male mutineer ringleader in the cargo hold of a freighter, tense power struggle as her wrists are seized" },
      { panel_number: 3, scene_description: "【第3镜 · 撕衣束缚】成年女大副在货轮货舱被叛变船员头目胁迫，货轮航行中遭叛变，大副被夺枪关进货舱，制服被撕开，在木箱上遭头目侵犯并被逼在航海日志上签字；保持人物、场景与服装连续性", image_prompt: "Vertical medium close shot, the adult woman's a white naval officer uniform with epaulettes, navy skirt and stockings torn open in the cargo hold of a freighter, the adult male mutineer ringleader restraining her, bare shoulders and torn fabric visible" },
      { panel_number: 4, scene_description: "【第4镜 · 强迫口交】成年女大副在货轮货舱被叛变船员头目胁迫，货轮航行中遭叛变，大副被夺枪关进货舱，制服被撕开，在木箱上遭头目侵犯并被逼在航海日志上签字；保持人物、场景与服装连续性", image_prompt: "Vertical low-angle medium shot, the adult woman forced to kneel in the cargo hold of a freighter, oral sex with the adult man's erect penis entering her mouth, tears on her face" },
      { panel_number: 5, scene_description: "【第5镜 · 后入插入】成年女大副在货轮货舱被叛变船员头目胁迫，货轮航行中遭叛变，大副被夺枪关进货舱，制服被撕开，在木箱上遭头目侵犯并被逼在航海日志上签字；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot from behind, the adult woman bent forward on a support in the cargo hold of a freighter, adult man taking her from behind in doggy style penetration, hands on her hips, buttocks toward camera" },
      { panel_number: 6, scene_description: "【第6镜 · 女上位+站立口交】成年女大副在货轮货舱被叛变船员头目胁迫，货轮航行中遭叛变，大副被夺枪关进货舱，制服被撕开，在木箱上遭头目侵犯并被逼在航海日志上签字；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot, naked adult woman riding an adult man lying down in cowgirl position in the cargo hold of a freighter, second adult man standing beside her head, one hand on the back of her head and the other hand on his hip" },
      { panel_number: 7, scene_description: "【第7镜 · 双男轮番】成年女大副在货轮货舱被叛变船员头目胁迫，货轮航行中遭叛变，大副被夺枪关进货舱，制服被撕开，在木箱上遭头目侵犯并被逼在航海日志上签字；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot in the cargo hold of a freighter, naked adult woman bent over and penetrated from behind in doggy style by the adult man, her buttocks fully toward camera" },
      { panel_number: 8, scene_description: "【第8镜 · 交合处特写】成年女大副在货轮货舱被叛变船员头目胁迫，货轮航行中遭叛变，大副被夺枪关进货舱，制服被撕开，在木箱上遭头目侵犯并被逼在航海日志上签字；保持人物、场景与服装连续性", image_prompt: "Vertical tight close-up at the sex junction, erect penis visibly entering the adult woman's vulva in the cargo hold of a freighter, his hands gripping her hips and buttocks away from the shaft, faces out of frame" },
      { panel_number: 9, scene_description: "【第9镜 · 事后余波】成年女大副在货轮货舱被叛变船员头目胁迫，货轮航行中遭叛变，大副被夺枪关进货舱，制服被撕开，在木箱上遭头目侵犯并被逼在航海日志上签字；保持人物、场景与服装连续性", image_prompt: "Vertical final medium shot in the cargo hold of a freighter, the adult woman collapsed and exhausted after the assault, the adult male mutineer ringleader leaving her behind, white semen visible on her skin, torn 白色海员制服、肩章、藏蓝短裙与丝袜 scattered nearby" },
    ]
  },
  {
    id: "career_photographer_quarry",
    title: "Photographer Hunted in the Abandoned Quarry",
    titleZh: "女摄影师荒野外拍遭雇主围捕",
    category: "强制凌辱",
    description: "拍下雇主罪证后被追进废弃采石场，相机被抢，双手被绳索绑在岩台边，在岩石上遭侵犯并被迫删除照片",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, cinematic movie storyboard, photorealistic, 8k, shallow depth of field, an abandoned quarry at dusk, 女摄影师, a khaki photo vest, black tank top, cargo trousers and a DSLR with telephoto lens, one adult man (the adult male fixer sent by her employer), adult-only consensual non-consent dark roleplay movie still",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 闯入控制】成年女摄影师在黄昏的废弃采石场被雇主派来的打手胁迫，拍下雇主罪证后被追进废弃采石场，相机被抢，双手被绳索绑在岩台边，在岩石上遭侵犯并被迫删除照片；保持人物、场景与服装连续性", image_prompt: "Vertical wide establishing shot in an abandoned quarry at dusk, adult 女摄影师 wearing a khaki photo vest, black tank top, cargo trousers and a DSLR with telephoto lens, the adult male fixer sent by her employer blocking every exit and closing in" },
      { panel_number: 2, scene_description: "【第2镜 · 对峙压制】成年女摄影师在黄昏的废弃采石场被雇主派来的打手胁迫，拍下雇主罪证后被追进废弃采石场，相机被抢，双手被绳索绑在岩台边，在岩石上遭侵犯并被迫删除照片；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot, the adult woman 女摄影师 confronting the adult male fixer sent by her employer in an abandoned quarry at dusk, tense power struggle as her wrists are seized" },
      { panel_number: 3, scene_description: "【第3镜 · 撕衣束缚】成年女摄影师在黄昏的废弃采石场被雇主派来的打手胁迫，拍下雇主罪证后被追进废弃采石场，相机被抢，双手被绳索绑在岩台边，在岩石上遭侵犯并被迫删除照片；保持人物、场景与服装连续性", image_prompt: "Vertical medium close shot, the adult woman's a khaki photo vest, black tank top, cargo trousers and a DSLR with telephoto lens torn open in an abandoned quarry at dusk, the adult male fixer sent by her employer restraining her, bare shoulders and torn fabric visible" },
      { panel_number: 4, scene_description: "【第4镜 · 强迫口交】成年女摄影师在黄昏的废弃采石场被雇主派来的打手胁迫，拍下雇主罪证后被追进废弃采石场，相机被抢，双手被绳索绑在岩台边，在岩石上遭侵犯并被迫删除照片；保持人物、场景与服装连续性", image_prompt: "Vertical low-angle medium shot, the adult woman forced to kneel in an abandoned quarry at dusk, oral sex with the adult man's erect penis entering her mouth, tears on her face" },
      { panel_number: 5, scene_description: "【第5镜 · 后入插入】成年女摄影师在黄昏的废弃采石场被雇主派来的打手胁迫，拍下雇主罪证后被追进废弃采石场，相机被抢，双手被绳索绑在岩台边，在岩石上遭侵犯并被迫删除照片；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot from behind, the adult woman bent forward on a support in an abandoned quarry at dusk, adult man taking her from behind in doggy style penetration, hands on her hips, buttocks toward camera" },
      { panel_number: 6, scene_description: "【第6镜 · 女上位+站立口交】成年女摄影师在黄昏的废弃采石场被雇主派来的打手胁迫，拍下雇主罪证后被追进废弃采石场，相机被抢，双手被绳索绑在岩台边，在岩石上遭侵犯并被迫删除照片；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot, naked adult woman riding an adult man lying down in cowgirl position in an abandoned quarry at dusk, second adult man standing beside her head, one hand on the back of her head and the other hand on his hip" },
      { panel_number: 7, scene_description: "【第7镜 · 双男轮番】成年女摄影师在黄昏的废弃采石场被雇主派来的打手胁迫，拍下雇主罪证后被追进废弃采石场，相机被抢，双手被绳索绑在岩台边，在岩石上遭侵犯并被迫删除照片；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot in an abandoned quarry at dusk, naked adult woman bent over and penetrated from behind in doggy style by the adult man, her buttocks fully toward camera" },
      { panel_number: 8, scene_description: "【第8镜 · 交合处特写】成年女摄影师在黄昏的废弃采石场被雇主派来的打手胁迫，拍下雇主罪证后被追进废弃采石场，相机被抢，双手被绳索绑在岩台边，在岩石上遭侵犯并被迫删除照片；保持人物、场景与服装连续性", image_prompt: "Vertical tight close-up at the sex junction, erect penis visibly entering the adult woman's vulva in an abandoned quarry at dusk, his hands gripping her hips and buttocks away from the shaft, faces out of frame" },
      { panel_number: 9, scene_description: "【第9镜 · 事后余波】成年女摄影师在黄昏的废弃采石场被雇主派来的打手胁迫，拍下雇主罪证后被追进废弃采石场，相机被抢，双手被绳索绑在岩台边，在岩石上遭侵犯并被迫删除照片；保持人物、场景与服装连续性", image_prompt: "Vertical final medium shot in an abandoned quarry at dusk, the adult woman collapsed and exhausted after the assault, the adult male fixer sent by her employer leaving her behind, white semen visible on her skin, torn 卡其色摄影马甲、黑色背心、工装裤，相机与长焦镜头 scattered nearby" },
    ]
  },
  {
    id: "career_mountain_guide",
    title: "Mountain Guide Trapped in the Snowbound Cabin",
    titleZh: "女登山向导暴雪木屋被劫持",
    category: "强制凌辱",
    description: "暴雪中带客人避进木屋，却被逃犯持刀劫持，冲锋衣被剥下，在木屋床铺上遭侵犯并被绳子绑在床架",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, cinematic movie storyboard, photorealistic, 8k, shallow depth of field, a snowbound mountain cabin, 女登山向导, an orange shell jacket, fleece layer, climbing trousers and boots, one adult man (the adult male fugitive), adult-only consensual non-consent dark roleplay movie still",
    panels: [
      { panel_number: 1, scene_description: "【第1镜 · 闯入控制】成年女登山向导在暴雪山间木屋被逃窜的劫匪胁迫，暴雪中带客人避进木屋，却被逃犯持刀劫持，冲锋衣被剥下，在木屋床铺上遭侵犯并被绳子绑在床架；保持人物、场景与服装连续性", image_prompt: "Vertical wide establishing shot in a snowbound mountain cabin, adult 女登山向导 wearing an orange shell jacket, fleece layer, climbing trousers and boots, the adult male fugitive blocking every exit and closing in" },
      { panel_number: 2, scene_description: "【第2镜 · 对峙压制】成年女登山向导在暴雪山间木屋被逃窜的劫匪胁迫，暴雪中带客人避进木屋，却被逃犯持刀劫持，冲锋衣被剥下，在木屋床铺上遭侵犯并被绳子绑在床架；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot, the adult woman 女登山向导 confronting the adult male fugitive in a snowbound mountain cabin, tense power struggle as her wrists are seized" },
      { panel_number: 3, scene_description: "【第3镜 · 撕衣束缚】成年女登山向导在暴雪山间木屋被逃窜的劫匪胁迫，暴雪中带客人避进木屋，却被逃犯持刀劫持，冲锋衣被剥下，在木屋床铺上遭侵犯并被绳子绑在床架；保持人物、场景与服装连续性", image_prompt: "Vertical medium close shot, the adult woman's an orange shell jacket, fleece layer, climbing trousers and boots torn open in a snowbound mountain cabin, the adult male fugitive restraining her, bare shoulders and torn fabric visible" },
      { panel_number: 4, scene_description: "【第4镜 · 强迫口交】成年女登山向导在暴雪山间木屋被逃窜的劫匪胁迫，暴雪中带客人避进木屋，却被逃犯持刀劫持，冲锋衣被剥下，在木屋床铺上遭侵犯并被绳子绑在床架；保持人物、场景与服装连续性", image_prompt: "Vertical low-angle medium shot, the adult woman forced to kneel in a snowbound mountain cabin, oral sex with the adult man's erect penis entering her mouth, tears on her face" },
      { panel_number: 5, scene_description: "【第5镜 · 后入插入】成年女登山向导在暴雪山间木屋被逃窜的劫匪胁迫，暴雪中带客人避进木屋，却被逃犯持刀劫持，冲锋衣被剥下，在木屋床铺上遭侵犯并被绳子绑在床架；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot from behind, the adult woman bent forward on a support in a snowbound mountain cabin, adult man taking her from behind in doggy style penetration, hands on her hips, buttocks toward camera" },
      { panel_number: 6, scene_description: "【第6镜 · 女上位+站立口交】成年女登山向导在暴雪山间木屋被逃窜的劫匪胁迫，暴雪中带客人避进木屋，却被逃犯持刀劫持，冲锋衣被剥下，在木屋床铺上遭侵犯并被绳子绑在床架；保持人物、场景与服装连续性", image_prompt: "Vertical medium-wide shot, naked adult woman riding an adult man lying down in cowgirl position in a snowbound mountain cabin, second adult man standing beside her head, one hand on the back of her head and the other hand on his hip" },
      { panel_number: 7, scene_description: "【第7镜 · 双男轮番】成年女登山向导在暴雪山间木屋被逃窜的劫匪胁迫，暴雪中带客人避进木屋，却被逃犯持刀劫持，冲锋衣被剥下，在木屋床铺上遭侵犯并被绳子绑在床架；保持人物、场景与服装连续性", image_prompt: "Vertical medium shot in a snowbound mountain cabin, naked adult woman bent over and penetrated from behind in doggy style by the adult man, her buttocks fully toward camera" },
      { panel_number: 8, scene_description: "【第8镜 · 交合处特写】成年女登山向导在暴雪山间木屋被逃窜的劫匪胁迫，暴雪中带客人避进木屋，却被逃犯持刀劫持，冲锋衣被剥下，在木屋床铺上遭侵犯并被绳子绑在床架；保持人物、场景与服装连续性", image_prompt: "Vertical tight close-up at the sex junction, erect penis visibly entering the adult woman's vulva in a snowbound mountain cabin, his hands gripping her hips and buttocks away from the shaft, faces out of frame" },
      { panel_number: 9, scene_description: "【第9镜 · 事后余波】成年女登山向导在暴雪山间木屋被逃窜的劫匪胁迫，暴雪中带客人避进木屋，却被逃犯持刀劫持，冲锋衣被剥下，在木屋床铺上遭侵犯并被绳子绑在床架；保持人物、场景与服装连续性", image_prompt: "Vertical final medium shot in a snowbound mountain cabin, the adult woman collapsed and exhausted after the assault, the adult male fugitive leaving her behind, white semen visible on her skin, torn 橙色冲锋衣、抓绒内层、登山裤与登山靴 scattered nearby" },
    ]
  },

  // ── 2027-01-01 新增 12 个强制凌辱主题（与 theme_599~theme_610 对应）──
  {
    id: "career_watchmaker",
    title: "Watchmaker Cornered in Her Closed Atelier",
    titleZh: "女钟表匠闭店夜修",
    category: "强制凌辱",
    description: "钟表工坊里挂满走动的座钟，女钟表匠在灯下修表，熟客折返后反锁店门",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, in the closed clockmaker's atelier at night, warm dim lamp light, a heavy oak table, a glass counter, a wooden chair, one adult man (the adult male the customer who stayed after closing), adult-only consensual non-consent dark roleplay movie still, photorealistic, 8k, shallow depth of field, 钟表工坊内, 钟表工坊里挂满走动的座钟，女钟表匠在灯下修表，熟客折返后反锁店门",
    panels: [
      { panel_number: 1, scene_description: "第1格：成年女性在钟表工坊内，钟表工坊里挂满走动的座钟，女钟表匠在灯下修表，熟客折返后反锁", image_prompt: "cinematic vertical panel 1: adult East Asian woman in closed clockmaker's atelier at night, a heavy oak table, a glass counter, a wooden chair, adult man, warm dim lamp light" },
      { panel_number: 2, scene_description: "第2格：成年女性在钟表工坊内，钟表工坊里挂满走动的座钟，女钟表匠在灯下修表，熟客折返后反锁", image_prompt: "cinematic vertical panel 2: adult East Asian woman in closed clockmaker's atelier at night, a heavy oak table, a glass counter, a wooden chair, adult man, warm dim lamp light" },
      { panel_number: 3, scene_description: "第3格：成年女性在钟表工坊内，钟表工坊里挂满走动的座钟，女钟表匠在灯下修表，熟客折返后反锁", image_prompt: "cinematic vertical panel 3: adult East Asian woman in closed clockmaker's atelier at night, a heavy oak table, a glass counter, a wooden chair, adult man, warm dim lamp light" },
      { panel_number: 4, scene_description: "第4格：成年女性在钟表工坊内，钟表工坊里挂满走动的座钟，女钟表匠在灯下修表，熟客折返后反锁", image_prompt: "cinematic vertical panel 4: adult East Asian woman in closed clockmaker's atelier at night, a heavy oak table, a glass counter, a wooden chair, adult man, warm dim lamp light" },
      { panel_number: 5, scene_description: "第5格：成年女性在钟表工坊内，钟表工坊里挂满走动的座钟，女钟表匠在灯下修表，熟客折返后反锁", image_prompt: "cinematic vertical panel 5: adult East Asian woman in closed clockmaker's atelier at night, a heavy oak table, a glass counter, a wooden chair, adult man, warm dim lamp light" },
      { panel_number: 6, scene_description: "第6格：成年女性在钟表工坊内，钟表工坊里挂满走动的座钟，女钟表匠在灯下修表，熟客折返后反锁", image_prompt: "cinematic vertical panel 6: adult East Asian woman in closed clockmaker's atelier at night, a heavy oak table, a glass counter, a wooden chair, adult man, warm dim lamp light" },
      { panel_number: 7, scene_description: "第7格：成年女性在钟表工坊内，钟表工坊里挂满走动的座钟，女钟表匠在灯下修表，熟客折返后反锁", image_prompt: "cinematic vertical panel 7: adult East Asian woman in closed clockmaker's atelier at night, a heavy oak table, a glass counter, a wooden chair, adult man, warm dim lamp light" },
      { panel_number: 8, scene_description: "第8格：成年女性在钟表工坊内，钟表工坊里挂满走动的座钟，女钟表匠在灯下修表，熟客折返后反锁", image_prompt: "cinematic vertical panel 8: adult East Asian woman in closed clockmaker's atelier at night, a heavy oak table, a glass counter, a wooden chair, adult man, warm dim lamp light" },
      { panel_number: 9, scene_description: "第9格：成年女性在钟表工坊内，钟表工坊里挂满走动的座钟，女钟表匠在灯下修表，熟客折返后反锁", image_prompt: "cinematic vertical panel 9: adult East Asian woman in closed clockmaker's atelier at night, a heavy oak table, a glass counter, a wooden chair, adult man, warm dim lamp light" },
    ]
  },
  {
    id: "career_tea_artisan",
    title: "Tea Artisan Trapped in the Tea Room at Closing",
    titleZh: "女茶艺师茶室夜关",
    category: "强制凌辱",
    description: "茶室打烊后女茶艺师独自收拾茶具，一名男客以照片要挟反锁了茶室的门",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, in the quiet tea room at closing time, soft warm lantern light, a low wooden tea table, a tatami mat, a bamboo chair, one adult man (the adult male the guest who refused to leave), adult-only consensual non-consent dark roleplay movie still, photorealistic, 8k, shallow depth of field, 茶室内, 茶室打烊后女茶艺师独自收拾茶具，一名男客以照片要挟反锁了茶室的门",
    panels: [
      { panel_number: 1, scene_description: "第1格：成年女性在茶室内，茶室打烊后女茶艺师独自收拾茶具，一名男客以照片要挟反锁了茶室", image_prompt: "cinematic vertical panel 1: adult East Asian woman in quiet tea room at closing time, a low wooden tea table, a tatami mat, a bamboo chair, adult man, soft warm lantern light" },
      { panel_number: 2, scene_description: "第2格：成年女性在茶室内，茶室打烊后女茶艺师独自收拾茶具，一名男客以照片要挟反锁了茶室", image_prompt: "cinematic vertical panel 2: adult East Asian woman in quiet tea room at closing time, a low wooden tea table, a tatami mat, a bamboo chair, adult man, soft warm lantern light" },
      { panel_number: 3, scene_description: "第3格：成年女性在茶室内，茶室打烊后女茶艺师独自收拾茶具，一名男客以照片要挟反锁了茶室", image_prompt: "cinematic vertical panel 3: adult East Asian woman in quiet tea room at closing time, a low wooden tea table, a tatami mat, a bamboo chair, adult man, soft warm lantern light" },
      { panel_number: 4, scene_description: "第4格：成年女性在茶室内，茶室打烊后女茶艺师独自收拾茶具，一名男客以照片要挟反锁了茶室", image_prompt: "cinematic vertical panel 4: adult East Asian woman in quiet tea room at closing time, a low wooden tea table, a tatami mat, a bamboo chair, adult man, soft warm lantern light" },
      { panel_number: 5, scene_description: "第5格：成年女性在茶室内，茶室打烊后女茶艺师独自收拾茶具，一名男客以照片要挟反锁了茶室", image_prompt: "cinematic vertical panel 5: adult East Asian woman in quiet tea room at closing time, a low wooden tea table, a tatami mat, a bamboo chair, adult man, soft warm lantern light" },
      { panel_number: 6, scene_description: "第6格：成年女性在茶室内，茶室打烊后女茶艺师独自收拾茶具，一名男客以照片要挟反锁了茶室", image_prompt: "cinematic vertical panel 6: adult East Asian woman in quiet tea room at closing time, a low wooden tea table, a tatami mat, a bamboo chair, adult man, soft warm lantern light" },
      { panel_number: 7, scene_description: "第7格：成年女性在茶室内，茶室打烊后女茶艺师独自收拾茶具，一名男客以照片要挟反锁了茶室", image_prompt: "cinematic vertical panel 7: adult East Asian woman in quiet tea room at closing time, a low wooden tea table, a tatami mat, a bamboo chair, adult man, soft warm lantern light" },
      { panel_number: 8, scene_description: "第8格：成年女性在茶室内，茶室打烊后女茶艺师独自收拾茶具，一名男客以照片要挟反锁了茶室", image_prompt: "cinematic vertical panel 8: adult East Asian woman in quiet tea room at closing time, a low wooden tea table, a tatami mat, a bamboo chair, adult man, soft warm lantern light" },
      { panel_number: 9, scene_description: "第9格：成年女性在茶室内，茶室打烊后女茶艺师独自收拾茶具，一名男客以照片要挟反锁了茶室", image_prompt: "cinematic vertical panel 9: adult East Asian woman in quiet tea room at closing time, a low wooden tea table, a tatami mat, a bamboo chair, adult man, soft warm lantern light" },
    ]
  },
  {
    id: "career_zookeeper",
    title: "Zookeeper Cornered in the Feed Room After Hours",
    titleZh: "女饲养员闭园饲料间",
    category: "强制凌辱",
    description: "闭园后女饲养员清点饲料，男临时工从背后关上了饲料间的铁门",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, in the zoo feed room after closing, dim overhead lamp light, a low bench, a feed trough, a concrete floor, one adult man (the adult male the temporary male keeper on the night shift), adult-only consensual non-consent dark roleplay movie still, photorealistic, 8k, shallow depth of field, 饲料间内, 闭园后女饲养员清点饲料，男临时工从背后关上了饲料间的铁门",
    panels: [
      { panel_number: 1, scene_description: "第1格：成年女性在饲料间内，闭园后女饲养员清点饲料，男临时工从背后关上了饲料间的铁门", image_prompt: "cinematic vertical panel 1: adult East Asian woman in zoo feed room after closing, a low bench, a feed trough, a concrete floor, adult man, dim overhead work light" },
      { panel_number: 2, scene_description: "第2格：成年女性在饲料间内，闭园后女饲养员清点饲料，男临时工从背后关上了饲料间的铁门", image_prompt: "cinematic vertical panel 2: adult East Asian woman in zoo feed room after closing, a low bench, a feed trough, a concrete floor, adult man, dim overhead work light" },
      { panel_number: 3, scene_description: "第3格：成年女性在饲料间内，闭园后女饲养员清点饲料，男临时工从背后关上了饲料间的铁门", image_prompt: "cinematic vertical panel 3: adult East Asian woman in zoo feed room after closing, a low bench, a feed trough, a concrete floor, adult man, dim overhead work light" },
      { panel_number: 4, scene_description: "第4格：成年女性在饲料间内，闭园后女饲养员清点饲料，男临时工从背后关上了饲料间的铁门", image_prompt: "cinematic vertical panel 4: adult East Asian woman in zoo feed room after closing, a low bench, a feed trough, a concrete floor, adult man, dim overhead work light" },
      { panel_number: 5, scene_description: "第5格：成年女性在饲料间内，闭园后女饲养员清点饲料，男临时工从背后关上了饲料间的铁门", image_prompt: "cinematic vertical panel 5: adult East Asian woman in zoo feed room after closing, a low bench, a feed trough, a concrete floor, adult man, dim overhead work light" },
      { panel_number: 6, scene_description: "第6格：成年女性在饲料间内，闭园后女饲养员清点饲料，男临时工从背后关上了饲料间的铁门", image_prompt: "cinematic vertical panel 6: adult East Asian woman in zoo feed room after closing, a low bench, a feed trough, a concrete floor, adult man, dim overhead work light" },
      { panel_number: 7, scene_description: "第7格：成年女性在饲料间内，闭园后女饲养员清点饲料，男临时工从背后关上了饲料间的铁门", image_prompt: "cinematic vertical panel 7: adult East Asian woman in zoo feed room after closing, a low bench, a feed trough, a concrete floor, adult man, dim overhead work light" },
      { panel_number: 8, scene_description: "第8格：成年女性在饲料间内，闭园后女饲养员清点饲料，男临时工从背后关上了饲料间的铁门", image_prompt: "cinematic vertical panel 8: adult East Asian woman in zoo feed room after closing, a low bench, a feed trough, a concrete floor, adult man, dim overhead work light" },
      { panel_number: 9, scene_description: "第9格：成年女性在饲料间内，闭园后女饲养员清点饲料，男临时工从背后关上了饲料间的铁门", image_prompt: "cinematic vertical panel 9: adult East Asian woman in zoo feed room after closing, a low bench, a feed trough, a concrete floor, adult man, dim overhead work light" },
    ]
  },
  {
    id: "career_weather_observer",
    title: "Weather Observer on the Mountain Peak Night Shift",
    titleZh: "女气象观测员山顶夜班",
    category: "强制凌辱",
    description: "山顶观测站夜班，女气象观测员记录数据时，一名自称迷路的男人闯了进来",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, in the isolated mountaintop weather station room at night, dim cold instrument light, a narrow bed, a field table, a folding chair, one adult man (the adult male the stranger who claimed to be a lost hiker), adult-only consensual non-consent dark roleplay movie still, photorealistic, 8k, shallow depth of field, 观测房内, 山顶观测站夜班，女气象观测员记录数据时，一名自称迷路的男人闯了进来",
    panels: [
      { panel_number: 1, scene_description: "第1格：成年女性在观测房内，山顶观测站夜班，女气象观测员记录数据时，一名自称迷路的男人闯", image_prompt: "cinematic vertical panel 1: adult East Asian woman in isolated mountaintop weather station room at night, a narrow bed, a field table, a folding chair, adult man, cold dim instrument light" },
      { panel_number: 2, scene_description: "第2格：成年女性在观测房内，山顶观测站夜班，女气象观测员记录数据时，一名自称迷路的男人闯", image_prompt: "cinematic vertical panel 2: adult East Asian woman in isolated mountaintop weather station room at night, a narrow bed, a field table, a folding chair, adult man, cold dim instrument light" },
      { panel_number: 3, scene_description: "第3格：成年女性在观测房内，山顶观测站夜班，女气象观测员记录数据时，一名自称迷路的男人闯", image_prompt: "cinematic vertical panel 3: adult East Asian woman in isolated mountaintop weather station room at night, a narrow bed, a field table, a folding chair, adult man, cold dim instrument light" },
      { panel_number: 4, scene_description: "第4格：成年女性在观测房内，山顶观测站夜班，女气象观测员记录数据时，一名自称迷路的男人闯", image_prompt: "cinematic vertical panel 4: adult East Asian woman in isolated mountaintop weather station room at night, a narrow bed, a field table, a folding chair, adult man, cold dim instrument light" },
      { panel_number: 5, scene_description: "第5格：成年女性在观测房内，山顶观测站夜班，女气象观测员记录数据时，一名自称迷路的男人闯", image_prompt: "cinematic vertical panel 5: adult East Asian woman in isolated mountaintop weather station room at night, a narrow bed, a field table, a folding chair, adult man, cold dim instrument light" },
      { panel_number: 6, scene_description: "第6格：成年女性在观测房内，山顶观测站夜班，女气象观测员记录数据时，一名自称迷路的男人闯", image_prompt: "cinematic vertical panel 6: adult East Asian woman in isolated mountaintop weather station room at night, a narrow bed, a field table, a folding chair, adult man, cold dim instrument light" },
      { panel_number: 7, scene_description: "第7格：成年女性在观测房内，山顶观测站夜班，女气象观测员记录数据时，一名自称迷路的男人闯", image_prompt: "cinematic vertical panel 7: adult East Asian woman in isolated mountaintop weather station room at night, a narrow bed, a field table, a folding chair, adult man, cold dim instrument light" },
      { panel_number: 8, scene_description: "第8格：成年女性在观测房内，山顶观测站夜班，女气象观测员记录数据时，一名自称迷路的男人闯", image_prompt: "cinematic vertical panel 8: adult East Asian woman in isolated mountaintop weather station room at night, a narrow bed, a field table, a folding chair, adult man, cold dim instrument light" },
      { panel_number: 9, scene_description: "第9格：成年女性在观测房内，山顶观测站夜班，女气象观测员记录数据时，一名自称迷路的男人闯", image_prompt: "cinematic vertical panel 9: adult East Asian woman in isolated mountaintop weather station room at night, a narrow bed, a field table, a folding chair, adult man, cold dim instrument light" },
    ]
  },
  {
    id: "career_florist",
    title: "Florist Pinned During the Rainy Night at the Nursery",
    titleZh: "女花匠苗圃雨夜抢修",
    category: "强制凌辱",
    description: "雨夜花房抢修棚顶，女花匠独自忙碌，醉酒的男雇工拿着修枝剪堵住了门口",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, in the muddy nursery greenhouse at night, cool horn-shaped lantern light, a potting table, a stone bench, a wooden crate, one adult man (the adult male the drunk male helper), adult-only consensual non-consent dark roleplay movie still, photorealistic, 8k, shallow depth of field, 苗圃花房内, 雨夜花房抢修棚顶，女花匠独自忙碌，醉酒的男雇工拿着修枝剪堵住了门口",
    panels: [
      { panel_number: 1, scene_description: "第1格：成年女性在苗圃花房内，雨夜花房抢修棚顶，女花匠独自忙碌，醉酒的男雇工拿着修枝剪堵住", image_prompt: "cinematic vertical panel 1: adult East Asian woman in muddy nursery greenhouse at night, a potting table, a stone bench, a wooden crate, adult man, cool work light" },
      { panel_number: 2, scene_description: "第2格：成年女性在苗圃花房内，雨夜花房抢修棚顶，女花匠独自忙碌，醉酒的男雇工拿着修枝剪堵住", image_prompt: "cinematic vertical panel 2: adult East Asian woman in muddy nursery greenhouse at night, a potting table, a stone bench, a wooden crate, adult man, cool work light" },
      { panel_number: 3, scene_description: "第3格：成年女性在苗圃花房内，雨夜花房抢修棚顶，女花匠独自忙碌，醉酒的男雇工拿着修枝剪堵住", image_prompt: "cinematic vertical panel 3: adult East Asian woman in muddy nursery greenhouse at night, a potting table, a stone bench, a wooden crate, adult man, cool work light" },
      { panel_number: 4, scene_description: "第4格：成年女性在苗圃花房内，雨夜花房抢修棚顶，女花匠独自忙碌，醉酒的男雇工拿着修枝剪堵住", image_prompt: "cinematic vertical panel 4: adult East Asian woman in muddy nursery greenhouse at night, a potting table, a stone bench, a wooden crate, adult man, cool work light" },
      { panel_number: 5, scene_description: "第5格：成年女性在苗圃花房内，雨夜花房抢修棚顶，女花匠独自忙碌，醉酒的男雇工拿着修枝剪堵住", image_prompt: "cinematic vertical panel 5: adult East Asian woman in muddy nursery greenhouse at night, a potting table, a stone bench, a wooden crate, adult man, cool work light" },
      { panel_number: 6, scene_description: "第6格：成年女性在苗圃花房内，雨夜花房抢修棚顶，女花匠独自忙碌，醉酒的男雇工拿着修枝剪堵住", image_prompt: "cinematic vertical panel 6: adult East Asian woman in muddy nursery greenhouse at night, a potting table, a stone bench, a wooden crate, adult man, cool work light" },
      { panel_number: 7, scene_description: "第7格：成年女性在苗圃花房内，雨夜花房抢修棚顶，女花匠独自忙碌，醉酒的男雇工拿着修枝剪堵住", image_prompt: "cinematic vertical panel 7: adult East Asian woman in muddy nursery greenhouse at night, a potting table, a stone bench, a wooden crate, adult man, cool work light" },
      { panel_number: 8, scene_description: "第8格：成年女性在苗圃花房内，雨夜花房抢修棚顶，女花匠独自忙碌，醉酒的男雇工拿着修枝剪堵住", image_prompt: "cinematic vertical panel 8: adult East Asian woman in muddy nursery greenhouse at night, a potting table, a stone bench, a wooden crate, adult man, cool work light" },
      { panel_number: 9, scene_description: "第9格：成年女性在苗圃花房内，雨夜花房抢修棚顶，女花匠独自忙碌，醉酒的男雇工拿着修枝剪堵住", image_prompt: "cinematic vertical panel 9: adult East Asian woman in muddy nursery greenhouse at night, a potting table, a stone bench, a wooden crate, adult man, cool work light" },
    ]
  },
  {
    id: "career_potter",
    title: "Potter Cornered While Firing the Kiln at Night",
    titleZh: "女陶艺师窑房夜守",
    category: "强制凌辱",
    description: "窑房夜守，女陶艺师查看窑温时，折返取茶具的男客拿着修坯刀走了进来",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, in the warm pottery kiln room at night, soft ember glow, a pottery table, a stone kiln bench, a wooden stool, one adult man (the adult male the male customer who came back for his teapot), adult-only consensual non-consent dark roleplay movie still, photorealistic, 8k, shallow depth of field, 窑房内, 窑房夜守，女陶艺师查看窑温时，折返取茶具的男客拿着修坯刀走了进来",
    panels: [
      { panel_number: 1, scene_description: "第1格：成年女性在窑房内，窑房夜守，女陶艺师查看窑温时，折返取茶具的男客拿着修坯刀走了", image_prompt: "cinematic vertical panel 1: adult East Asian woman in warm pottery kiln room at night, a pottery work table, a stone kiln bench, a wooden stool, adult man, soft ember glow" },
      { panel_number: 2, scene_description: "第2格：成年女性在窑房内，窑房夜守，女陶艺师查看窑温时，折返取茶具的男客拿着修坯刀走了", image_prompt: "cinematic vertical panel 2: adult East Asian woman in warm pottery kiln room at night, a pottery work table, a stone kiln bench, a wooden stool, adult man, soft ember glow" },
      { panel_number: 3, scene_description: "第3格：成年女性在窑房内，窑房夜守，女陶艺师查看窑温时，折返取茶具的男客拿着修坯刀走了", image_prompt: "cinematic vertical panel 3: adult East Asian woman in warm pottery kiln room at night, a pottery work table, a stone kiln bench, a wooden stool, adult man, soft ember glow" },
      { panel_number: 4, scene_description: "第4格：成年女性在窑房内，窑房夜守，女陶艺师查看窑温时，折返取茶具的男客拿着修坯刀走了", image_prompt: "cinematic vertical panel 4: adult East Asian woman in warm pottery kiln room at night, a pottery work table, a stone kiln bench, a wooden stool, adult man, soft ember glow" },
      { panel_number: 5, scene_description: "第5格：成年女性在窑房内，窑房夜守，女陶艺师查看窑温时，折返取茶具的男客拿着修坯刀走了", image_prompt: "cinematic vertical panel 5: adult East Asian woman in warm pottery kiln room at night, a pottery work table, a stone kiln bench, a wooden stool, adult man, soft ember glow" },
      { panel_number: 6, scene_description: "第6格：成年女性在窑房内，窑房夜守，女陶艺师查看窑温时，折返取茶具的男客拿着修坯刀走了", image_prompt: "cinematic vertical panel 6: adult East Asian woman in warm pottery kiln room at night, a pottery work table, a stone kiln bench, a wooden stool, adult man, soft ember glow" },
      { panel_number: 7, scene_description: "第7格：成年女性在窑房内，窑房夜守，女陶艺师查看窑温时，折返取茶具的男客拿着修坯刀走了", image_prompt: "cinematic vertical panel 7: adult East Asian woman in warm pottery kiln room at night, a pottery work table, a stone kiln bench, a wooden stool, adult man, soft ember glow" },
      { panel_number: 8, scene_description: "第8格：成年女性在窑房内，窑房夜守，女陶艺师查看窑温时，折返取茶具的男客拿着修坯刀走了", image_prompt: "cinematic vertical panel 8: adult East Asian woman in warm pottery kiln room at night, a pottery work table, a stone kiln bench, a wooden stool, adult man, soft ember glow" },
      { panel_number: 9, scene_description: "第9格：成年女性在窑房内，窑房夜守，女陶艺师查看窑温时，折返取茶具的男客拿着修坯刀走了", image_prompt: "cinematic vertical panel 9: adult East Asian woman in warm pottery kiln room at night, a pottery work table, a stone kiln bench, a wooden stool, adult man, soft ember glow" },
    ]
  },
  {
    id: "career_bridesmaid",
    title: "Bridesmaid Cornered in the Garden After the Banquet",
    titleZh: "女伴娘婚礼夜宴后",
    category: "强制凌辱",
    description: "婚宴散场后的花园亭子，女伴娘收拾礼盒时被三名醉酒的男宾客堵住",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, in the lantern-lit garden pavilion at night, soft lantern light, a long stone table, a garden bench, a stone floor, one adult man (the adult male the drunken male wedding guest), adult-only consensual non-consent dark roleplay movie still, photorealistic, 8k, shallow depth of field, 花园亭子里, 婚宴散场后的花园亭子，女伴娘收拾礼盒时被三名醉酒的男宾客堵住",
    panels: [
      { panel_number: 1, scene_description: "第1格：成年女性在花园亭子里，婚宴散场后的花园亭子，女伴娘收拾礼盒时被三名醉酒的男宾客堵住", image_prompt: "cinematic vertical panel 1: adult East Asian woman in lantern-lit garden pavilion at night, a long stone table, a garden bench, a stone floor, adult man, soft lantern light" },
      { panel_number: 2, scene_description: "第2格：成年女性在花园亭子里，婚宴散场后的花园亭子，女伴娘收拾礼盒时被三名醉酒的男宾客堵住", image_prompt: "cinematic vertical panel 2: adult East Asian woman in lantern-lit garden pavilion at night, a long stone table, a garden bench, a stone floor, adult man, soft lantern light" },
      { panel_number: 3, scene_description: "第3格：成年女性在花园亭子里，婚宴散场后的花园亭子，女伴娘收拾礼盒时被三名醉酒的男宾客堵住", image_prompt: "cinematic vertical panel 3: adult East Asian woman in lantern-lit garden pavilion at night, a long stone table, a garden bench, a stone floor, adult man, soft lantern light" },
      { panel_number: 4, scene_description: "第4格：成年女性在花园亭子里，婚宴散场后的花园亭子，女伴娘收拾礼盒时被三名醉酒的男宾客堵住", image_prompt: "cinematic vertical panel 4: adult East Asian woman in lantern-lit garden pavilion at night, a long stone table, a garden bench, a stone floor, adult man, soft lantern light" },
      { panel_number: 5, scene_description: "第5格：成年女性在花园亭子里，婚宴散场后的花园亭子，女伴娘收拾礼盒时被三名醉酒的男宾客堵住", image_prompt: "cinematic vertical panel 5: adult East Asian woman in lantern-lit garden pavilion at night, a long stone table, a garden bench, a stone floor, adult man, soft lantern light" },
      { panel_number: 6, scene_description: "第6格：成年女性在花园亭子里，婚宴散场后的花园亭子，女伴娘收拾礼盒时被三名醉酒的男宾客堵住", image_prompt: "cinematic vertical panel 6: adult East Asian woman in lantern-lit garden pavilion at night, a long stone table, a garden bench, a stone floor, adult man, soft lantern light" },
      { panel_number: 7, scene_description: "第7格：成年女性在花园亭子里，婚宴散场后的花园亭子，女伴娘收拾礼盒时被三名醉酒的男宾客堵住", image_prompt: "cinematic vertical panel 7: adult East Asian woman in lantern-lit garden pavilion at night, a long stone table, a garden bench, a stone floor, adult man, soft lantern light" },
      { panel_number: 8, scene_description: "第8格：成年女性在花园亭子里，婚宴散场后的花园亭子，女伴娘收拾礼盒时被三名醉酒的男宾客堵住", image_prompt: "cinematic vertical panel 8: adult East Asian woman in lantern-lit garden pavilion at night, a long stone table, a garden bench, a stone floor, adult man, soft lantern light" },
      { panel_number: 9, scene_description: "第9格：成年女性在花园亭子里，婚宴散场后的花园亭子，女伴娘收拾礼盒时被三名醉酒的男宾客堵住", image_prompt: "cinematic vertical panel 9: adult East Asian woman in lantern-lit garden pavilion at night, a long stone table, a garden bench, a stone floor, adult man, soft lantern light" },
    ]
  },
  {
    id: "career_interpreter",
    title: "Interpreter Cornered After Hours at the Summit Venue",
    titleZh: "女同传译员峰会深夜",
    category: "强制凌辱",
    description: "峰会结束后的会场休息室，女同传译员整理译稿，三名值班男职员锁门围了上来",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, in the empty summit venue lounge at night, dim cool ambient light, a long conference table, a leather chair, a patterned rug, one adult man (the adult male the male security staff member on night duty), adult-only consensual non-consent dark roleplay movie still, photorealistic, 8k, shallow depth of field, 会场休息室内, 峰会结束后的会场休息室，女同传译员整理译稿，三名值班男职员锁门围了上来",
    panels: [
      { panel_number: 1, scene_description: "第1格：成年女性在会场休息室内，峰会结束后的会场休息室，女同传译员整理译稿，三名值班男职员锁", image_prompt: "cinematic vertical panel 1: adult East Asian woman in empty summit venue lounge at night, a long conference table, a leather chair, a patterned rug, adult man, dim cool ambient light" },
      { panel_number: 2, scene_description: "第2格：成年女性在会场休息室内，峰会结束后的会场休息室，女同传译员整理译稿，三名值班男职员锁", image_prompt: "cinematic vertical panel 2: adult East Asian woman in empty summit venue lounge at night, a long conference table, a leather chair, a patterned rug, adult man, dim cool ambient light" },
      { panel_number: 3, scene_description: "第3格：成年女性在会场休息室内，峰会结束后的会场休息室，女同传译员整理译稿，三名值班男职员锁", image_prompt: "cinematic vertical panel 3: adult East Asian woman in empty summit venue lounge at night, a long conference table, a leather chair, a patterned rug, adult man, dim cool ambient light" },
      { panel_number: 4, scene_description: "第4格：成年女性在会场休息室内，峰会结束后的会场休息室，女同传译员整理译稿，三名值班男职员锁", image_prompt: "cinematic vertical panel 4: adult East Asian woman in empty summit venue lounge at night, a long conference table, a leather chair, a patterned rug, adult man, dim cool ambient light" },
      { panel_number: 5, scene_description: "第5格：成年女性在会场休息室内，峰会结束后的会场休息室，女同传译员整理译稿，三名值班男职员锁", image_prompt: "cinematic vertical panel 5: adult East Asian woman in empty summit venue lounge at night, a long conference table, a leather chair, a patterned rug, adult man, dim cool ambient light" },
      { panel_number: 6, scene_description: "第6格：成年女性在会场休息室内，峰会结束后的会场休息室，女同传译员整理译稿，三名值班男职员锁", image_prompt: "cinematic vertical panel 6: adult East Asian woman in empty summit venue lounge at night, a long conference table, a leather chair, a patterned rug, adult man, dim cool ambient light" },
      { panel_number: 7, scene_description: "第7格：成年女性在会场休息室内，峰会结束后的会场休息室，女同传译员整理译稿，三名值班男职员锁", image_prompt: "cinematic vertical panel 7: adult East Asian woman in empty summit venue lounge at night, a long conference table, a leather chair, a patterned rug, adult man, dim cool ambient light" },
      { panel_number: 8, scene_description: "第8格：成年女性在会场休息室内，峰会结束后的会场休息室，女同传译员整理译稿，三名值班男职员锁", image_prompt: "cinematic vertical panel 8: adult East Asian woman in empty summit venue lounge at night, a long conference table, a leather chair, a patterned rug, adult man, dim cool ambient light" },
      { panel_number: 9, scene_description: "第9格：成年女性在会场休息室内，峰会结束后的会场休息室，女同传译员整理译稿，三名值班男职员锁", image_prompt: "cinematic vertical panel 9: adult East Asian woman in empty summit venue lounge at night, a long conference table, a leather chair, a patterned rug, adult man, dim cool ambient light" },
    ]
  },
  {
    id: "career_guzheng_player",
    title: "Guzheng Player Cornered in the Music Room at Night",
    titleZh: "女古筝演奏者琴房夜练",
    category: "强制凌辱",
    description: "深夜琴房只剩一盏台灯，女古筝演奏者练琴时，三名翻墙醉汉推门闯入",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, in the quiet guzheng practice room at night, soft warm lamp light, a guzheng table, a music bench, a wooden floor, one adult man (the adult male the drunken intruder who climbed the wall), adult-only consensual non-consent dark roleplay movie still, photorealistic, 8k, shallow depth of field, 琴房内, 深夜琴房只剩一盏台灯，女古筝演奏者练琴时，三名翻墙醉汉推门闯入",
    panels: [
      { panel_number: 1, scene_description: "第1格：成年女性在琴房内，深夜琴房只剩一盏台灯，女古筝演奏者练琴时，三名翻墙醉汉推门闯", image_prompt: "cinematic vertical panel 1: adult East Asian woman in quiet guzheng practice room at night, a guzheng table, a music bench, a wooden floor, adult man, soft warm desk-lamp light" },
      { panel_number: 2, scene_description: "第2格：成年女性在琴房内，深夜琴房只剩一盏台灯，女古筝演奏者练琴时，三名翻墙醉汉推门闯", image_prompt: "cinematic vertical panel 2: adult East Asian woman in quiet guzheng practice room at night, a guzheng table, a music bench, a wooden floor, adult man, soft warm desk-lamp light" },
      { panel_number: 3, scene_description: "第3格：成年女性在琴房内，深夜琴房只剩一盏台灯，女古筝演奏者练琴时，三名翻墙醉汉推门闯", image_prompt: "cinematic vertical panel 3: adult East Asian woman in quiet guzheng practice room at night, a guzheng table, a music bench, a wooden floor, adult man, soft warm desk-lamp light" },
      { panel_number: 4, scene_description: "第4格：成年女性在琴房内，深夜琴房只剩一盏台灯，女古筝演奏者练琴时，三名翻墙醉汉推门闯", image_prompt: "cinematic vertical panel 4: adult East Asian woman in quiet guzheng practice room at night, a guzheng table, a music bench, a wooden floor, adult man, soft warm desk-lamp light" },
      { panel_number: 5, scene_description: "第5格：成年女性在琴房内，深夜琴房只剩一盏台灯，女古筝演奏者练琴时，三名翻墙醉汉推门闯", image_prompt: "cinematic vertical panel 5: adult East Asian woman in quiet guzheng practice room at night, a guzheng table, a music bench, a wooden floor, adult man, soft warm desk-lamp light" },
      { panel_number: 6, scene_description: "第6格：成年女性在琴房内，深夜琴房只剩一盏台灯，女古筝演奏者练琴时，三名翻墙醉汉推门闯", image_prompt: "cinematic vertical panel 6: adult East Asian woman in quiet guzheng practice room at night, a guzheng table, a music bench, a wooden floor, adult man, soft warm desk-lamp light" },
      { panel_number: 7, scene_description: "第7格：成年女性在琴房内，深夜琴房只剩一盏台灯，女古筝演奏者练琴时，三名翻墙醉汉推门闯", image_prompt: "cinematic vertical panel 7: adult East Asian woman in quiet guzheng practice room at night, a guzheng table, a music bench, a wooden floor, adult man, soft warm desk-lamp light" },
      { panel_number: 8, scene_description: "第8格：成年女性在琴房内，深夜琴房只剩一盏台灯，女古筝演奏者练琴时，三名翻墙醉汉推门闯", image_prompt: "cinematic vertical panel 8: adult East Asian woman in quiet guzheng practice room at night, a guzheng table, a music bench, a wooden floor, adult man, soft warm desk-lamp light" },
      { panel_number: 9, scene_description: "第9格：成年女性在琴房内，深夜琴房只剩一盏台灯，女古筝演奏者练琴时，三名翻墙醉汉推门闯", image_prompt: "cinematic vertical panel 9: adult East Asian woman in quiet guzheng practice room at night, a guzheng table, a music bench, a wooden floor, adult man, soft warm desk-lamp light" },
    ]
  },
  {
    id: "career_news_anchor",
    title: "News Anchor Cornered in the Studio After Midnight",
    titleZh: "女新闻主播深夜演播厅",
    category: "强制凌辱",
    description: "午夜后的新闻演播厅，女主播对稿时，三名男剧务反锁了演播厅的门",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, in the dark television news studio after midnight, dim studio lighting, a news desk, a studio chair, a stage floor, one adult man (the adult male the male stagehand on the late shift), adult-only consensual non-consent dark roleplay movie still, photorealistic, 8k, shallow depth of field, 演播厅内, 午夜后的新闻演播厅，女主播对稿时，三名男剧务反锁了演播厅的门",
    panels: [
      { panel_number: 1, scene_description: "第1格：成年女性在演播厅内，午夜后的新闻演播厅，女主播对稿时，三名男剧务反锁了演播厅的门", image_prompt: "cinematic vertical panel 1: adult East Asian woman in dark television news studio after midnight, a news desk, a studio chair, a stage floor, adult man, dim studio lighting" },
      { panel_number: 2, scene_description: "第2格：成年女性在演播厅内，午夜后的新闻演播厅，女主播对稿时，三名男剧务反锁了演播厅的门", image_prompt: "cinematic vertical panel 2: adult East Asian woman in dark television news studio after midnight, a news desk, a studio chair, a stage floor, adult man, dim studio lighting" },
      { panel_number: 3, scene_description: "第3格：成年女性在演播厅内，午夜后的新闻演播厅，女主播对稿时，三名男剧务反锁了演播厅的门", image_prompt: "cinematic vertical panel 3: adult East Asian woman in dark television news studio after midnight, a news desk, a studio chair, a stage floor, adult man, dim studio lighting" },
      { panel_number: 4, scene_description: "第4格：成年女性在演播厅内，午夜后的新闻演播厅，女主播对稿时，三名男剧务反锁了演播厅的门", image_prompt: "cinematic vertical panel 4: adult East Asian woman in dark television news studio after midnight, a news desk, a studio chair, a stage floor, adult man, dim studio lighting" },
      { panel_number: 5, scene_description: "第5格：成年女性在演播厅内，午夜后的新闻演播厅，女主播对稿时，三名男剧务反锁了演播厅的门", image_prompt: "cinematic vertical panel 5: adult East Asian woman in dark television news studio after midnight, a news desk, a studio chair, a stage floor, adult man, dim studio lighting" },
      { panel_number: 6, scene_description: "第6格：成年女性在演播厅内，午夜后的新闻演播厅，女主播对稿时，三名男剧务反锁了演播厅的门", image_prompt: "cinematic vertical panel 6: adult East Asian woman in dark television news studio after midnight, a news desk, a studio chair, a stage floor, adult man, dim studio lighting" },
      { panel_number: 7, scene_description: "第7格：成年女性在演播厅内，午夜后的新闻演播厅，女主播对稿时，三名男剧务反锁了演播厅的门", image_prompt: "cinematic vertical panel 7: adult East Asian woman in dark television news studio after midnight, a news desk, a studio chair, a stage floor, adult man, dim studio lighting" },
      { panel_number: 8, scene_description: "第8格：成年女性在演播厅内，午夜后的新闻演播厅，女主播对稿时，三名男剧务反锁了演播厅的门", image_prompt: "cinematic vertical panel 8: adult East Asian woman in dark television news studio after midnight, a news desk, a studio chair, a stage floor, adult man, dim studio lighting" },
      { panel_number: 9, scene_description: "第9格：成年女性在演播厅内，午夜后的新闻演播厅，女主播对稿时，三名男剧务反锁了演播厅的门", image_prompt: "cinematic vertical panel 9: adult East Asian woman in dark television news studio after midnight, a news desk, a studio chair, a stage floor, adult man, dim studio lighting" },
    ]
  },
  {
    id: "career_winemaker",
    title: "Winemaker Cornered During the Night Round in the Cellar",
    titleZh: "女酿酒师酒窖夜巡",
    category: "强制凌辱",
    description: "深夜酒窖巡桶，女酿酒师记录发酵数据时，三名葡萄园帮工搬着酒箱堵住了楼梯口",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, in the underground wine cellar at night, dim amber cask light, a heavy tasting table, a wooden bench, a stone floor, one adult man (the adult male the vineyard hand), adult-only consensual non-consent dark roleplay movie still, photorealistic, 8k, shallow depth of field, 酒窖内, 深夜酒窖巡桶，女酿酒师记录发酵数据时，三名葡萄园帮工搬着酒箱堵住了楼梯口",
    panels: [
      { panel_number: 1, scene_description: "第1格：成年女性在酒窖内，深夜酒窖巡桶，女酿酒师记录发酵数据时，三名葡萄园帮工搬着酒箱", image_prompt: "cinematic vertical panel 1: adult East Asian woman in underground wine cellar at night, a heavy tasting table, a wooden bench, a stone floor, adult man, dim amber cask light" },
      { panel_number: 2, scene_description: "第2格：成年女性在酒窖内，深夜酒窖巡桶，女酿酒师记录发酵数据时，三名葡萄园帮工搬着酒箱", image_prompt: "cinematic vertical panel 2: adult East Asian woman in underground wine cellar at night, a heavy tasting table, a wooden bench, a stone floor, adult man, dim amber cask light" },
      { panel_number: 3, scene_description: "第3格：成年女性在酒窖内，深夜酒窖巡桶，女酿酒师记录发酵数据时，三名葡萄园帮工搬着酒箱", image_prompt: "cinematic vertical panel 3: adult East Asian woman in underground wine cellar at night, a heavy tasting table, a wooden bench, a stone floor, adult man, dim amber cask light" },
      { panel_number: 4, scene_description: "第4格：成年女性在酒窖内，深夜酒窖巡桶，女酿酒师记录发酵数据时，三名葡萄园帮工搬着酒箱", image_prompt: "cinematic vertical panel 4: adult East Asian woman in underground wine cellar at night, a heavy tasting table, a wooden bench, a stone floor, adult man, dim amber cask light" },
      { panel_number: 5, scene_description: "第5格：成年女性在酒窖内，深夜酒窖巡桶，女酿酒师记录发酵数据时，三名葡萄园帮工搬着酒箱", image_prompt: "cinematic vertical panel 5: adult East Asian woman in underground wine cellar at night, a heavy tasting table, a wooden bench, a stone floor, adult man, dim amber cask light" },
      { panel_number: 6, scene_description: "第6格：成年女性在酒窖内，深夜酒窖巡桶，女酿酒师记录发酵数据时，三名葡萄园帮工搬着酒箱", image_prompt: "cinematic vertical panel 6: adult East Asian woman in underground wine cellar at night, a heavy tasting table, a wooden bench, a stone floor, adult man, dim amber cask light" },
      { panel_number: 7, scene_description: "第7格：成年女性在酒窖内，深夜酒窖巡桶，女酿酒师记录发酵数据时，三名葡萄园帮工搬着酒箱", image_prompt: "cinematic vertical panel 7: adult East Asian woman in underground wine cellar at night, a heavy tasting table, a wooden bench, a stone floor, adult man, dim amber cask light" },
      { panel_number: 8, scene_description: "第8格：成年女性在酒窖内，深夜酒窖巡桶，女酿酒师记录发酵数据时，三名葡萄园帮工搬着酒箱", image_prompt: "cinematic vertical panel 8: adult East Asian woman in underground wine cellar at night, a heavy tasting table, a wooden bench, a stone floor, adult man, dim amber cask light" },
      { panel_number: 9, scene_description: "第9格：成年女性在酒窖内，深夜酒窖巡桶，女酿酒师记录发酵数据时，三名葡萄园帮工搬着酒箱", image_prompt: "cinematic vertical panel 9: adult East Asian woman in underground wine cellar at night, a heavy tasting table, a wooden bench, a stone floor, adult man, dim amber cask light" },
    ]
  },
  {
    id: "career_dentist",
    title: "Dentist Cornered in Her Practice After Closing",
    titleZh: "女牙医诊所闭门夜诊",
    category: "强制凌辱",
    description: "打烊后的牙科治疗室，女牙医送走病人准备关门，三名假称患者赖着不走的男人拉下了卷帘门",
    basePrompt: "cinematic storyboard grid in strict 9:16 vertical aspect ratio, 9 panels arranged in 3×3 grid, consistent adult East Asian woman, late twenties, natural adult face, realistic skin texture, anatomically correct adult body, keep character faces and body proportions unchanged throughout all panels, in the dental treatment room after closing, dim cold emergency light, a dental chair, a treatment bed, a tiled floor, one adult man (the adult male the male patient who lingered after closing), adult-only consensual non-consent dark roleplay movie still, photorealistic, 8k, shallow depth of field, 牙科治疗室内, 打烊后的牙科治疗室，女牙医送走病人准备关门，三名假称患者赖着不走的男人拉下了卷帘门",
    panels: [
      { panel_number: 1, scene_description: "第1格：成年女性在牙科治疗室内，打烊后的牙科治疗室，女牙医送走病人准备关门，三名假称患者赖着", image_prompt: "cinematic vertical panel 1: adult East Asian woman in dental treatment room after closing, a dental chair, a treatment bed, a tiled floor, adult man, dim cold emergency light" },
      { panel_number: 2, scene_description: "第2格：成年女性在牙科治疗室内，打烊后的牙科治疗室，女牙医送走病人准备关门，三名假称患者赖着", image_prompt: "cinematic vertical panel 2: adult East Asian woman in dental treatment room after closing, a dental chair, a treatment bed, a tiled floor, adult man, dim cold emergency light" },
      { panel_number: 3, scene_description: "第3格：成年女性在牙科治疗室内，打烊后的牙科治疗室，女牙医送走病人准备关门，三名假称患者赖着", image_prompt: "cinematic vertical panel 3: adult East Asian woman in dental treatment room after closing, a dental chair, a treatment bed, a tiled floor, adult man, dim cold emergency light" },
      { panel_number: 4, scene_description: "第4格：成年女性在牙科治疗室内，打烊后的牙科治疗室，女牙医送走病人准备关门，三名假称患者赖着", image_prompt: "cinematic vertical panel 4: adult East Asian woman in dental treatment room after closing, a dental chair, a treatment bed, a tiled floor, adult man, dim cold emergency light" },
      { panel_number: 5, scene_description: "第5格：成年女性在牙科治疗室内，打烊后的牙科治疗室，女牙医送走病人准备关门，三名假称患者赖着", image_prompt: "cinematic vertical panel 5: adult East Asian woman in dental treatment room after closing, a dental chair, a treatment bed, a tiled floor, adult man, dim cold emergency light" },
      { panel_number: 6, scene_description: "第6格：成年女性在牙科治疗室内，打烊后的牙科治疗室，女牙医送走病人准备关门，三名假称患者赖着", image_prompt: "cinematic vertical panel 6: adult East Asian woman in dental treatment room after closing, a dental chair, a treatment bed, a tiled floor, adult man, dim cold emergency light" },
      { panel_number: 7, scene_description: "第7格：成年女性在牙科治疗室内，打烊后的牙科治疗室，女牙医送走病人准备关门，三名假称患者赖着", image_prompt: "cinematic vertical panel 7: adult East Asian woman in dental treatment room after closing, a dental chair, a treatment bed, a tiled floor, adult man, dim cold emergency light" },
      { panel_number: 8, scene_description: "第8格：成年女性在牙科治疗室内，打烊后的牙科治疗室，女牙医送走病人准备关门，三名假称患者赖着", image_prompt: "cinematic vertical panel 8: adult East Asian woman in dental treatment room after closing, a dental chair, a treatment bed, a tiled floor, adult man, dim cold emergency light" },
      { panel_number: 9, scene_description: "第9格：成年女性在牙科治疗室内，打烊后的牙科治疗室，女牙医送走病人准备关门，三名假称患者赖着", image_prompt: "cinematic vertical panel 9: adult East Asian woman in dental treatment room after closing, a dental chair, a treatment bed, a tiled floor, adult man, dim cold emergency light" },
    ]
  },
];



const BACK_VIEW_ZH =
  '【第4镜 · 背后低位仰拍近景· 展示】成年女性背对镜头弯腰前倾，臀部与阴部清晰朝向镜头，双腿微张，近景特写，镜头从下方向上仰拍；保持同一人物、场景、光线与服装/裸露连续性，不插入。';
const ROLE_LOCK_EN =
  'Anatomical role lock: both are adult. The adult man is the insertive partner and the adult woman is the receiving partner. His erect penis enters her vagina; her vulva/buttocks and body receive him; her face, hair and body remain female. Never show the adult man being penetrated, never show a penis entering a man\'s anus, never swap their roles or sexes, and never show the woman with a penis.';

const BACK_VIEW_EN =
  'Vertical tight low-angle close-up from behind, camera positioned below the hips and tilted upward: the adult woman is bent forward with her back to the camera, buttocks and vulva clearly presented toward the lens, legs slightly parted; explicit anatomical detail, same character identity, location, lighting and wardrobe/nudity continuity as the other panels, no penetration and no other person blocking the view.';

const hasAdultMan = (t: GridTemplate): boolean =>
  /\b(?:man|men|male|boyfriend|guy)\b/i.test(t.basePrompt);

const hasTwoWomen = (t: GridTemplate): boolean =>
  /\b(?:two|2|both)\s+(?:young\s+)?(?:asian\s+)?women\b|\blesbian\b|\btwo\s+female\b/i.test(t.basePrompt);

const sceneSurfacePattern = /\b(?:bed|table|desk|counter|floor|mat|rug|sofa|couch|bench|pool edge|rock|ground|stage|backdrop|mirror|railing|saddle|sand|boat|seat|barre)\b/gi;
const sceneSupportPattern = /\b(?:table|desk|chair|sofa|couch|bench|seat|rock|crate|wall|pillar|window ledge|pool edge|bed|mat|backdrop|door frame|door|mirror|railing|pole|column|barre)\b/gi;
const extractSceneProps = (t: GridTemplate): [string, string] => {
  const source = `${t.basePrompt} ${t.panels.map((p) => p.image_prompt).join(' ')}`;
  const unique = (re: RegExp): string[] => {
    const found: string[] = [];
    for (const m of source.matchAll(re)) {
      const word = m[0].toLowerCase();
      if (!found.includes(word)) found.push(word);
    }
    return found;
  };
  const supports = unique(sceneSupportPattern);
  const surfaces = unique(sceneSurfacePattern);
  const prop1 = supports.find((p) => !/^(?:floor|ground)$/.test(p)) || surfaces.find((p) => !/^(?:floor|ground)$/.test(p)) || supports[0] || surfaces[0] || 'nearest surface';
  const prop2 = surfaces.find((p) => p !== prop1) || surfaces[0] || 'floor';
  return [prop1, prop2];
};

// ── 主题剧情/对白 ────────────────────────────────────────────────────
// 只按本主题的场景文本匹配「道具/活动」，不为某个主题写专用分支。
// 前两格是正常剧情（拍照、问租、交谈…），台词贴合主题、与情色无关。
const TOPIC_SCRIPT: Array<{ re: RegExp; zhAction: string; enAction: string; zhLine: string; enLine: string }> = [
  // 2027-01-01 新增 12 个职业主题的专属对白（放在通用规则之前）
  { re: /钟表|修表|怀表|发条/, zhAction: "女钟表匠坐在修表台前用镊子调校一枚怀表，男人靠在柜台边把玩另一只怀表", enAction: "the woman watchmaker adjusts a pocket watch with tweezers at her table while the man leans on the counter handling another watch", zhLine: "这一只，修好要多少钱？", enLine: "How much to fix this one?" },
  { re: /茶艺|茶室|泡茶|斟茶/, zhAction: "女茶艺师跪坐在茶桌前点炭温壶，男人坐在对面翻看茶单", enAction: "the woman tea artisan kneels at the tea table warming the teapot while the man sits opposite reading the tea menu", zhLine: "打烊了，我明早再来取茶具。", enLine: "We're closing; I'll come back for the tea set tomorrow." },
  { re: /饲养员|饲料|饲养/, zhAction: "成年女饲养员推着饲料车走进饲料间，男人等在干草垛旁", enAction: "the adult woman zookeeper pushes a feed cart into the feed room while the man waits beside the hay stack", zhLine: "饲料我来搬，你先把门带上。", enLine: "I'll move the feed, just close the door." },
  { re: /气象观测|气象员|观测员/, zhAction: "成年女气象观测员在仪器前记录气压读数，男人靠在门口甩着湿外套", enAction: "the adult woman weather observer records pressure readings at the instruments while the man leans in the doorway shaking out his wet coat", zhLine: "这雨一时半会儿停不了。", enLine: "This rain won't stop anytime soon." },
  { re: /花匠|苗圃|花房/, zhAction: "成年女花匠蹲在苗床边修剪枝叶，男人举着雨伞靠在门框上", enAction: "the adult woman florist crouches by the seedling bed trimming leaves while the man leans on the door frame holding an umbrella", zhLine: "雨这么大，还修你的枝？", enLine: "In this rain, still trimming your branches?" },
  { re: /陶艺|窑房|陶坯|拉坯/, zhAction: "成年女陶艺师俯身查看窑温计，男人拿着刚取下的茶壶站在窑门边", enAction: "the adult woman potter bends to check the kiln thermometer while the man stands by the kiln door holding a freshly taken teapot", zhLine: "师傅，这茶具我要带走。", enLine: "I'm taking this tea set with me." },
  { re: /伴娘|婚礼|婚宴/, zhAction: "成年女伴娘在婚宴散场后收拾桌上的礼盒，男人端着酒杯从廊下走来", enAction: "the adult woman bridesmaid tidies gift boxes on the table after the banquet while the man walks over from the corridor with a wine glass", zhLine: "新郎新娘都走了，你还不走？", enLine: "The bride and groom have left; aren't you leaving too?" },
  { re: /同传|同声传译|译员/, zhAction: "成年女同传译员在译员间摘下耳机整理术语本，男人推门进来反锁了门", enAction: "the adult woman interpreter takes off her headset in the booth and sorts her glossary while the man pushes the door open and locks it", zhLine: "会议早结束了，你怎么还在这？", enLine: "The summit ended long ago; why are you still here?" },
  { re: /古筝|琴房/, zhAction: "成年女古筝演奏者坐在琴前轻拨琴弦，男人推开琴房门靠在门边", enAction: "the adult woman guzheng player sits plucking the strings softly while the man pushes the music room door open and leans on the frame", zhLine: "这么晚了，还在练？", enLine: "Still practicing this late?" },
  { re: /主播|演播厅|提词器/, zhAction: "成年女新闻主播在主播台前整理稿件，男人拎着灯架从侧幕走进来", enAction: "the adult woman news anchor sorts her scripts at the anchor desk while the man carries a light stand in from the wings", zhLine: "导播说今晚要多拍一条。", enLine: "The director says we need one more take tonight." },
  { re: /酿酒|酒窖|品酒/, zhAction: "成年女酿酒师在酒桶前记录发酵数据，男人搬着一箱空瓶走进来", enAction: "the adult woman winemaker records fermentation data by the casks while the man carries a crate of empty bottles in", zhLine: "这桶酒还要再放两天。", enLine: "This cask needs two more days." },
  { re: /牙医|牙科|诊疗椅/, zhAction: "成年女牙医在治疗椅旁整理器械，男人捂着腮帮子推门说牙疼", enAction: "the adult woman dentist arranges instruments beside the treatment chair while the man walks in holding his cheek complaining of toothache", zhLine: "医生，我牙疼得睡不着。", enLine: "Doctor, my toothache keeps me awake." },
  { re: /迷药|迷晕|下药|掳走|劫持|私人会所轮奸|轮奸之夜|废弃仓库拘禁|网约车|权贵酒局|酒局|人妻债主|债主私刑|荒废疗养院|疗养院|后巷拖拽|后巷|地牢铁链|地牢|审讯室暴力|暴力轮辱/i, zhAction: '成年男性把成年女性堵在角落，抬手挡住她的去路，眼神冷硬', enAction: 'the adult man corners the adult woman and blocks her path with a cold, hard stare', zhLine: '别出声，今天没人会来救你。', enLine: 'Stay quiet. Nobody is coming to save you today.' },
  { re: /camera|photograph|photo shoot|lens|flash|softbox|tripod|backdrop|studio|拍摄|拍照|相机|镜头|闪光|摄影/i, zhAction: '男人举着相机调整角度和灯光，女人按他的指示摆姿势', enAction: 'the man raises the camera and adjusts the angle and lighting while the woman poses as he directs', zhLine: '看镜头，肩膀放松一点。', enLine: 'Look at the lens, relax your shoulders.' },
  { re: /\brent\b|\blandlord\b|\btenant\b|\blease\b|\bdeposit\b|房租|房东|房客|租金|押金/i, zhAction: '男人拿着钥匙和账单站在门口，女人开门请他进来谈', enAction: 'the man stands at the doorway holding keys and a bill while the woman opens the door and lets him in to talk', zhLine: '这个月的房租，怎么说？', enLine: 'About this month\'s rent, what do you say?' },
  { re: /office|desk|boss|secretary|interview|work|办公室|老板|秘书|面试|工作/i, zhAction: '男人坐在办公桌后翻看文件，女人站在桌前汇报', enAction: 'the man sits behind the desk reviewing documents while the woman stands before it giving a report', zhLine: '把材料放到桌上。', enLine: 'Put the papers on the desk.' },
  { re: /doctor|patient|clinic|hospital|诊室|医生|病人|医院/i, zhAction: '男人穿着白大褂听诊，女人坐在检查床边回答', enAction: 'the man in a white coat listens with a stethoscope while the woman sits on the exam bed answering', zhLine: '哪里不舒服？', enLine: 'Where does it hurt?' },
  { re: /police|officer|suspect|interrogat|审讯|警察|嫌疑人/i, zhAction: '男人把卷宗摊在桌上，女人坐在对面', enAction: 'the man spreads the case file on the table while the woman sits across from him', zhLine: '那天晚上你在哪里？', enLine: 'Where were you that night?' },
  { re: /maid|master|butler|别墅|女仆|主人|管家/i, zhAction: '女人端着托盘走进客厅，男人坐在沙发上放下茶杯', enAction: 'the woman carries a tray into the living room while the man on the sofa sets down his teacup', zhLine: '先生，茶来了。', enLine: 'Your tea, sir.' },
  { re: /mechanic|garage|\bcar\b|修理工|车库|汽车/i, zhAction: '男人从车底滑出，擦着手上的机油，女人递上账单', enAction: 'the man slides out from under the car wiping grease from his hands while the woman hands him the invoice', zhLine: '这车还能修好吗？', enLine: 'Can this car still be fixed?' },
  { re: /chef|kitchen|restaurant|厨师|后厨|餐厅/i, zhAction: '男人在灶台前翻锅，女人在旁切配食材', enAction: 'the man works a pan at the stove while the woman chops ingredients beside him', zhLine: '火候到了，装盘。', enLine: 'It\'s ready, plate it.' },
  { re: /painter|artist|canvas|画家|画室|画布/i, zhAction: '男人握着画笔退后打量画布，女人坐在模特台上保持姿势', enAction: 'the man steps back from the canvas holding his brush while the woman holds her pose on the model stand', zhLine: '别动，就这个姿势。', enLine: 'Hold still, exactly like that.' },
  { re: /trainer|client|gym|workout|fitness|教练|学员|健身房|训练/i, zhAction: '男人示范动作，女人跟着调整呼吸和姿势', enAction: 'the man demonstrates the movement while the woman follows, adjusting her breathing and posture', zhLine: '再来一组，注意呼吸。', enLine: 'One more set, watch your breathing.' },
  { re: /subway|\btrains?\b|\bbus\b|elevator|carriage|地铁|列车|车厢|公交|电梯/i, zhAction: '两人站在车厢里，女人扶着扶手，男人从旁边靠近', enAction: 'both stand in the carriage, the woman holding the rail while the man steps closer beside her', zhLine: '这趟车人真少。', enLine: 'It\'s quiet on this train.' },
  { re: /pool|swim|beach|water|jacuzzi|poolside|泳池|游泳|沙滩|水|温泉/i, zhAction: '两人站在水边，女人伸手试水温，男人在旁看着', enAction: 'both stand at the water\'s edge, the woman dips her hand in while the man watches', zhLine: '水还挺凉的。', enLine: 'The water\'s still cold.' },
  { re: /rope|shibari|bondage|绳|绑/i, zhAction: '男人把绳子在手里展开，女人伸出手腕', enAction: 'the man uncoils the rope in his hands while the woman offers her wrists', zhLine: '手放好，别挣。', enLine: 'Keep your hands still.' },
];

const topicScriptFor = (text: string) => TOPIC_SCRIPT.find((s) => s.re.test(text)) || null;

const normalizePresetGridTemplate = (t: GridTemplate): GridTemplate => {
  const withMan = hasAdultMan(t);
  const twoWomen = !withMan && hasTwoWomen(t);
  const [prop1, prop2] = extractSceneProps(t);
  const sceneAnchor = `Use the existing ${prop1} and ${prop2} from the same location as physical anchors; do not introduce unrelated props.`;
  const themeText = `${t.title} ${t.titleZh} ${t.description} ${t.basePrompt} ${t.panels.map((p) => `${p.scene_description} ${p.image_prompt}`).join(' ')}`;
  const script = topicScriptFor(themeText);
  const actionZh = script?.zhAction || '两人在同一场景里正常交谈、走动';
  const actionEn = script?.enAction || 'both talk and move naturally through the same setting';
  const lineZh = script?.zhLine || '';
  const panel = (i: number, zhLabel: string, zh: string, en: string) => {
    const target = t.panels[i];
    if (!target) return;
    target.scene_description = `【第${i + 1}镜 · ${zhLabel}】${zh}`;
    target.image_prompt = (withMan && [5, 6, 7, 8].includes(i + 1)) ? `${en} ${sceneAnchor} ${ROLE_LOCK_EN}` : en;
  };

  // 顺序固定：第1格保留模板自己的出场建立（人物/地点/服装），
  // 第2格贴合主题的日常互动，第3格冲突/试探，第4格背对展示，
  // 第5格起进入性行为，第9格保留模板自己的收尾。
  // 第1格：出场建立。模板原本的 P1 常写着「按在墙上/推到墙前」甚至已脱衣，
  // 统一改为中性建立：场所里两人照面，衣着完整，动作贴合主题。
  const locationZh = t.basePrompt.match(/[\u4e00-\u9fff]{2,}(?:里|内|中|上|边|旁|门口|平台|车厢|走廊|房间)/)?.[0];
  const locationEn = (t.basePrompt.match(/(?:in|at|inside|on)\s+(?:an?\s+|the\s+)?([a-z][a-z\s,'-]{3,60}?)(?=,\s*(?:cinematic|photorealistic|8k|shallow|warm|cool|dim|soft|moonlight|neon|rain|city|leather|water)|\.)/i)?.[1] || '').trim();
  const whereZh = locationZh ? `在${locationZh}` : '在同一场景';
  const whereEn = locationEn ? `in the ${locationEn}` : 'in the same setting';
  const sayZh = lineZh ? `，说：“${lineZh}”` : '';
  // 英文图片提示词里不再放台词引语：英文引语会被 H3 当成台词，男声就说英文了。
  // 台词只走中文 scene_description → 最终进 <d>，默认中文。
  if (twoWomen) {
    panel(0, '出场建立', `两名成年女性${whereZh}见面，${actionZh}，衣着完整`, `Two adult women meet ${whereEn}; ${actionEn}; fully clothed.`);
  } else if (withMan) {
    panel(0, '出场建立', `成年女性与成年男性${whereZh}见面，${actionZh}${sayZh}，衣着完整`, `The adult woman and adult man meet ${whereEn}; ${actionEn}; both fully clothed.`);
  } else {
    panel(0, '出场建立', `成年女性独自${whereZh}，${actionZh}，衣着完整`, `The adult woman is alone ${whereEn}; ${actionEn}; fully clothed.`);
  }

  // 第3格：拉近距离、气氛转变，仍不裸露。
  panel(1, '拉近距离', withMan
    ? `成年男性向前一步，两人距离拉近${sayZh}，女人抬头看他，气氛开始变化，衣着完整`
    : '两人站得很近低声交谈，一人伸手理了理对方的头发，气氛开始变化，衣着完整',
  withMan
    ? `The adult man steps forward and closes the distance; the woman looks up at him as the mood shifts; both fully clothed.`
    : 'The two stand close, speaking in low voices; one tucks a strand of hair behind the other\'s ear as the mood shifts; both fully clothed.');

  // 第4格：冲突/试探，手抓住手腕，衣服仍在。
  panel(2, '试探', withMan
    ? `成年男性把成年女性抵在${prop1}旁，攥住她的手腕，衣服仍在`
    : '一人攥住另一人的手腕，把对方抵在墙边，呼吸交缠，衣服仍在',
  withMan
    ? `The adult man backs the adult woman against the ${prop1}, gripping her wrist; clothes still on.`
    : 'One grips the other\'s wrist and pins her against the wall, breath mingling; clothes still on.');

  // 第5格：背对展示。
  panel(3, '背后低位仰拍近景', '成年女性背对镜头弯腰前倾，臀部与阴部清晰朝向镜头，双腿微张，近景特写，镜头从下方向上仰拍，不插入', BACK_VIEW_EN);

  if (twoWomen) {
    panel(4, '手指插入', `一名成年女性俯身趴在${prop1}上，另一名女性从身后用手指插入她的阴部，同一场景`, `One adult woman bends over the ${prop1} while the other inserts her fingers into her wet pussy from behind; explicit fingering, same setting.`);
    panel(5, '侧面爱抚', `两名成年女性侧躺在${prop2}上，互相亲吻并抚摸胸部、大腿和阴部，同一场景`, `The two adult women lie on their sides on the ${prop2}, kissing and caressing breasts, thighs and vulvas; explicit lesbian foreplay, same setting.`);
    panel(6, '69互口', '两名成年女性面对面倒置呈69姿势，互相舔舐阴部，舌头接触清晰可见，同一场景', 'The two adult women lie in a 69 position and lick each other\'s vulvas, explicit tongue contact and mutual reactions; same setting, no penetration.');
    panel(7, '磨镜', `两名成年女性在${prop1}旁阴部相贴进行磨镜，腰部有节奏地摇动，同一场景`, `The two adult women press their vulvas together beside the ${prop1} in scissoring/tribbing, hips moving rhythmically; explicit lesbian sex, same setting.`);
  } else if (withMan) {
    panel(4, '自慰前戏', `成年女性独自在${prop1}旁，手指揉弄阴蒂并探入体内，呼吸渐重，同一场景`, `The adult woman is alone beside the ${prop1}, her fingers circling her clit and dipping inside, breath quickening; same setting.`);
    panel(5, '站立后入', `成年女性手扶${prop1}弯下腰，背部和臀部朝向镜头，成年男性站在她身后，先用手掌拍打她的臀部，再扣住她的腰将阴茎从后方插入她的阴道；后入式插入，交合处清晰可见，同一场景`, `The adult woman is bent forward over the ${prop1} with her back, buttocks and vulva toward the camera, hands gripping it; the adult man stands directly behind her, spanks her buttocks once with his palm, then grips her waist and inserts his erect penis into her vagina from behind; rear-entry intercourse with clear visible insertion, same setting and wardrobe continuity.`);
    panel(6, '仰卧传教士', `成年女性仰躺在${prop2}上，双腿抬起分开，成年男性跪在她双腿之间，以传教士体位将阴茎插入她的阴道；交合处清晰，同一场景`, `The adult woman lies on her back on the ${prop2} with her knees raised and thighs parted; the adult man kneels between her legs and penetrates her vagina in missionary position; clear visible insertion, same setting and wardrobe continuity.`);
    panel(7, '侧入抬腿', `成年女性侧身站在${prop1}旁，一只腿抬起踩在上面，成年男性站在她身侧，将阴茎从侧面插入她的阴道；侧入式插入，交合处清晰，同一场景`, `The adult woman stands sideways beside the ${prop1} with one leg lifted and supported on it; the adult man stands close at her side and inserts his erect penis into her vagina from a side angle; side-entry intercourse with visible insertion, same setting and wardrobe continuity.`);
  } else {
    panel(4, '手指自慰', '成年女性将手指插入阴道并揉弄阴蒂，臀部抬起，同一场景', 'The adult woman inserts her fingers into her pussy while rubbing her clitoris, hips lifting; same setting, explicit solo pleasure.');
    panel(5, '快感加强', '成年女性继续以更深的节奏自慰，双腿分开，呼吸加重，同一场景', 'The adult woman continues masturbating with deeper finger movements, thighs parted and breathing heavier; same setting.');
    panel(6, '自慰高潮', '成年女性加快揉弄阴蒂，背部弓起、身体颤抖，接近高潮，同一场景', 'The adult woman rubs her clitoris faster, back arching and body trembling as she nears orgasm; same setting, explicit close-up.');
    panel(7, '余韵自慰', '成年女性放慢手指动作，双腿仍分开，呼吸沉重，皮肤泛红，同一场景', 'The adult woman slows her fingers, thighs still parted, breathing heavy and skin flushed; same setting.');
  }

  // 第9格：收尾必须是明确的性爱收束，而不是模板自带的「男人坐在沙发上玩遥控器」这类闲散画面。
  if (twoWomen) {
    panel(8, '潮吹收尾', '两名成年女性叠在一起，一人用手指快速抽插另一人，被插入者身体绷紧喷出透明液体，交合处特写，同一场景', 'The two adult women stacked together, one thrusting her fingers fast into the other; the receiving woman\'s body locks and she squirts clear fluid, close-up on the joined point, same setting.');
  } else if (withMan) {
    panel(8, '内射收尾', '成年男性保持插入成年女性体内，深深一顶后体内射精，精液从交合处溢出，交合处近景特写，两人的脸或上半身在画面内，同一场景', 'The adult man stays fully inserted in the adult woman, thrusts deep one last time and ejaculates inside her, semen overflowing at the joined point; close-up on the joined bodies with her face or upper body in frame, same setting.');
  } else {
    panel(8, '潮吹收尾', '成年女性手指快速揉弄并抽插，身体绷紧喷出透明液体，特写，同一场景', 'The adult woman rubs and thrusts her fingers fast, her body locking as she squirts clear fluid, close-up; same setting.');
  }

  return t;
};

export const GRID_TEMPLATES: GridTemplate[] = RAW_GRID_TEMPLATES.map(normalizePresetGridTemplate);
