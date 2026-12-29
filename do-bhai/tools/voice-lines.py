"""Every spoken line. id | cast | text that appears on the card (where it plays) | what is said.
The screen shows English; the voice speaks Hindi. An empty card text means a street bark."""
CAST = { # Besura / Kokoro voice, pace, pitch shift applied by pack-audio.py
 'arjun':('hm_omega',1.05,1.10), 'kabir':('hf_beta',1.1,1.20), 'aai':('hf_alpha',.85,.95), 'narr':('hm_psi',.9,.94),
 'tukaram':('hm_psi',.85,.88), 'bashir':('hm_omega',.85,.86), 'pakya':('hm_omega',1.1,.97), 'sawant':('hm_psi',.8,.84),
 'ammi':('hf_alpha',.95,.88), 'rekha':('hf_beta',1.15,.95), 'tara':('hf_beta',1.0,1.03), 'doctor':('hm_psi',1.0,1.02),
 'police':('hm_omega',1.1,.90), 'guddu':('hm_psi',1.2,1.10), 'chikna':('hf_alpha',1.05,1.22), 'man':('hm_psi',1.05,1.06) }
LINES = '''
intro|narr|Three months ago the Dhamangaon|तीन महीने पहले धामणगाँव का बाँध टूटा, और नदी पूरा गाँव ले गई। अर्जुन, पंद्रह साल का। कबीर, नौ का। चर्चगेट पर उतरे, जेब में तीन सौ रुपये। चौकीदार ने बस इतना कहा: वो चोर थी, भाग गई। अब घर है एक नीली तिरपाल, और एक दूसरे का साथ।
chor|kabir|BHAIYA! AAI KA PHOTO!|भैया! आई का फ़ोटो!
photo|kabir|I saw this same sun yesterday|भैया... ये वाला सूरज मैंने कल भी देखा था। एक डब्बेवाले के टिफ़िन पर।
kitaab|kabir|Meera Didi says I learn fast|भैया, मीरा दीदी बोलती हैं मैं जल्दी सीखता हूँ। अब मैं आपको भी सिखाऊँगा। ऐसा मुँह मत बनाओ!
tuk1|tukaram|Forty years, two lakh tiffins|चालीस साल, दो लाख टिफ़िन, एक भी ग़लती नहीं। रंगों का मतलब जानना है? तो डब्बेवाले की तरह दौड़ो।
tuk2|tukaram|Not bad, chhote|बुरा नहीं है, छोटे।
tuk3|tukaram|That one? Some cook|वो वाला? शांति निवास की कोई बाई बनाती है। शांता नाम बताती है। आठ महीने से।
suraj|arjun|Lakhon log suraj|लाखों लोग सूरज बनाते हैं, छोटू।
dadar1|kabir|Nine-forty-two Dadar Fast|नौ बयालीस! दादर फ़ास्ट!
ammi1|ammi|Mogra gajra, fresh. Sell 5|मोगरा गजरा, एकदम ताज़ा। सिग्नल पे पाँच बेच दे, तो तू मेरा सिग्नल बॉय। पर हवलदार नया है, उसकी नज़र से बचके।
ammi2|ammi|From today you get the good flowers|शाबाश! आज से अच्छे वाले फूल पहले तुझे।
pak1|pakya|School ke liye paise|स्कूल के लिए पैसे चाहिए ना? तीन सौ। एक पैकेट, मरीन ड्राइव पे खड़ी टैक्सी तक। खोलना मत। और छोटे को साथ मत लाना।
pak2|pakya|Dekha? Easy|देखा? आसान है। काम की कमी नहीं है, अर्जुन।
gaana|kabir|S song|भैया! ये तो आई का गाना है!
chanda|aai|Chanda mama door ke|चंदा मामा दूर के, पुए पकाएँ बूर के...
fight1|arjun|Woh chor thi, Kabir|वो चोर थी, कबीर! चौकीदार ने कहा ना। वो भाग गई। हमें छोड़ के चली गई!
fight2|kabir|Then why is she still drawing|तो फिर वो अब तक सूरज क्यों बना रही है?
pak3|pakya|Listen. I collect for Dada|सुन। कल रात सावंत के आदमियों ने उस मंदिर से एक बही उठाई है। जिसने लिखी, उसे ढूँढ रहे हैं। शांता। तेरी आई है ना?
pak4|pakya|in the site office. Tonight|साइट ऑफ़िस में है। आज रात। एक ही चौकीदार। फिर भागना। आख़िरी लोकल आधी रात को छूटती है।
dam|kabir|D-H-A-M-A-N|धा... मण... गाँव। भैया... ये तो हमारा बाँध है।
saw0|sawant|would like to meet the brothers|विक्रम सावंत तुम दोनों भाइयों से मिलना चाहते हैं। मरीन ड्राइव। अकेले आना।
saw1|sawant|A flat in my new tower|पचास लाख। मेरे नए टावर में एक फ़्लैट। छोटे के लिए असली स्कूल। और तुम्हारी माँ, सही सलामत। बस, वो छोटी सी किताब मुझे दे दो।
saw2|sawant|Or you take it to a newspaper|या फिर अख़बार में दे दो। देखते हैं ये शहर किसकी बात मानता है। एक बिल्डर की, या फ़ुटपाथ के दो लड़कों की।
suns|kabir|She has been walking in circles|भैया... वो हमारे ही चारों तरफ़ घूम रही है।
aai1|narr|Eight months she has been|आठ महीनों से वो कोई और है।
dadar2|kabir|NINE-FORTY-TWO, DADAR|नौ बयालीस! दादर फ़ास्ट!
bash1|bashir|Thirty-one years I have driven|इकतीस साल ये शहर चलाया है मैंने। अब घुटने मना करते हैं। पर रानी? रानी हाँ बोलती है।
bash2|bashir|Take her round. If you|एक चक्कर लगा के आओ। बिना खरोंच वापस लाए, तो तुम्हारी। और हॉर्न भी तुम्हारा। बम्बई में हॉर्न एक ज़बान है।
bash3|bashir|She is yours, beta|अब ये तुम्हारी है, बेटा। लोग हाथ दिखाएँगे। जो थका हुआ लगे, उसके लिए ज़रूर रुकना।
rekha|rekha|The gutter has come up|अर्जुन! नाला घर में घुस आया है! तेरी तिरपाल बह गई! और छोटे का सिर देख, जल रहा है!
torch|arjun|Chhotu, torch!|डरना मत, छोटू। मैं हूँ ना। कस के पकड़ो।
doc|doctor|Another hour and we would|एक घंटा और हो जाता, तो बात कुछ और होती। इसे उठा के लाने का ख़याल किसका था?
bridge|kabir|You said she left us|आपने कहा था वो हमें छोड़ के चली गई। ऐसे कहा था... जैसे आप चाहते थे कि ये सच हो।
tara|tara|You two are everywhere|तुम दोनों हर जगह दिखते हो। मुझे सावंत की साइट पे नज़र चाहिए। रात के ट्रक, नंबर प्लेट। पैसे ज़्यादा नहीं दे सकती।
lost|chikna|Mummy said stand at|मम्मी ने बोला बड़ी घड़ी के नीचे खड़ा रह। कौन सी बड़ी घड़ी?
guddu|guddu|That face! Raw|तुम! हाँ तुम! ये चेहरा! एकदम असली! मुझे दो लड़के चाहिए। तुम भागोगे, हीरो बचाएगा!
mango|chikna|There is a mango truck|एक आम का ट्रक है। पीछे का दरवाज़ा खुला रहता है। एक लंबा चाहिए, एक छोटा।
dog|kabir|he is ALSO an orphan|भैया, इसका भी कोई नहीं है।
cop1|police|Kahan bhaag raha tha|हाँ हीरो। कहाँ भाग रहा था?
cop2|police|ek thaana. Chalo|दो भाई, एक थाना। चलो।
cop3|police|I have been running since|मरीन लाइन्स से दौड़ रहा हूँ तेरे पीछे! मेरे घुटने बिल भेजेंगे तुझे!
sawaari|man|Kitna loge|कितना लोगे, भैया?
true|aai|You got tall|कितना... कितना लंबा हो गया रे तू।
endT|narr|The flat is on the 30th|कभी-कभी अर्जुन काँच के पास खड़ा होता है, और नीचे देखता है। दो छोटे लड़के, एक नीली तिरपाल के नीचे सो रहे हैं।
endB|narr|Arjun takes the ledger to the press alone|दस साल बाद, वकील कबीर पवार ने धामणगाँव का केस फिर से खोला। पहली गवाह थी, शांता नाम की एक रसोइया।
endC|narr|Nine years old, Kabir walks|हर रोज़ तीन बजे, अच्छी कमीज़ वाला एक लड़का स्कूल के सामने खड़ा रहता है। बस उसे बाहर आते देखने के लिए।
b_chai|man||चाय! गरम चाय!
b_vada|guddu||वड़ा पाव! गरमागरम वड़ा पाव!
b_gajra|ammi||गजरा! ताज़ा मोगरा गजरा!
b_stop1|police||ए! रुक! रुक जा!
b_stop2|police||पकड़ो उसको!
b_oye1|man||अरे! देख के चल ना!
b_oye2|rekha||हाय राम! अंधा है क्या?
b_pa|tara||प्लेटफ़ॉर्म क्रमांक एक पर आने वाली लोकल, बोरीवली के लिए तेज़ लोकल है।
b_k_hungry|kabir||भैया, भूख लगी है।
b_k_run|kabir||भैया, भागो! पुलिस!
b_k_fun|kabir||भैया, और तेज़! और तेज़!
b_k_wait|kabir||भैया, रुको ना!
b_k_yes|kabir||हो गया भैया! हो गया!
b_a_come|arjun||चलो, छोटू। चलो।
b_a_run|arjun||भाग, कबीर, भाग!
b_a_ouch|arjun||आह! संभल के।
'''
ROWS = [l.split('|') for l in LINES.strip().split('\n')]
if __name__ == '__main__':
    import json; print(json.dumps([{'id':r[0],'voice':CAST[r[1]][0],'speed':CAST[r[1]][1],'text':r[3]} for r in ROWS], ensure_ascii=False))
