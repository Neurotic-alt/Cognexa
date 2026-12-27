package app.cognexaai.study.preview;

import android.app.Activity;
import android.content.*;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.widget.*;
import java.util.Locale;

public final class MainActivity extends Activity {
  private static final int INK=0xff314639, PAPER=0xfff8f5ed, WHITE=0xfffffdf8;
  private final Handler handler=new Handler(Looper.getMainLooper());
  private LinearLayout page;
  private TextView clock;
  private Button play;
  private long end, remaining=1500000L;
  private int dp(int v){return Math.round(v*getResources().getDisplayMetrics().density);}
  private GradientDrawable shape(int color){
    GradientDrawable d=new GradientDrawable();
    d.setColor(color); d.setCornerRadius(dp(18)); return d;
  }
  private TextView label(String text,int size,boolean bold){
    TextView v=new TextView(this); v.setText(text);v.setTextColor(INK);v.setTextSize(size);
    if(bold)v.setTypeface(Typeface.DEFAULT_BOLD);
    v.setPadding(0,dp(8),0,dp(8));page.addView(v);return v;
  }
  private Button action(LinearLayout host,String title,boolean primary,View.OnClickListener listener){
    Button b=new Button(this);b.setText(title);b.setAllCaps(false);b.setTextSize(16);
    b.setTextColor(primary?WHITE:INK);b.setBackground(shape(primary?INK:WHITE));
    b.setPadding(dp(12),dp(12),dp(12),dp(12));b.setMinimumHeight(dp(54));
    LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);
    if(host.getOrientation()==LinearLayout.HORIZONTAL){p.width=0;p.weight=1;p.setMargins(dp(3),0,dp(3),0);}
    else p.setMargins(0,dp(4),0,dp(4));
    b.setOnClickListener(listener);host.addView(b,p);return b;
  }
  private void visit(String path){
    Intent i=new Intent(Intent.ACTION_VIEW,Uri.parse("https://cognexaai.lovable.app"+path));
    Bundle opts=new Bundle();opts.putBinder("android.support.customtabs.extra.SESSION",null);
    i.putExtras(opts);i.putExtra("android.support.customtabs.extra.TOOLBAR_COLOR",INK);
    try{startActivity(i);}catch(ActivityNotFoundException ex){
      Toast.makeText(this,"A web browser is needed to open study pages.",Toast.LENGTH_LONG).show();
    }
  }
  private void save(){
    getPreferences(MODE_PRIVATE).edit().putLong("end",end).putLong("remaining",remaining).apply();
  }
  private final Runnable tick=new Runnable(){
    public void run(){
      handler.removeCallbacks(this);
      if(end>0){
        remaining=Math.max(0,Math.min(1500000L,end-System.currentTimeMillis()));
        if(remaining==0){end=0;save();clock.announceForAccessibility("Focus session complete");}
        else handler.postDelayed(this,500);
      }
      long s=(remaining+999)/1000;
      clock.setText(s==0?"Session complete":String.format(Locale.US,"%02d:%02d",s/60,s%60));
      play.setText(end>0?"Pause":remaining==1500000L?"Start":remaining==0?"Again":"Resume");
    }
  };
  public void onCreate(Bundle state){
    super.onCreate(state);
    SharedPreferences prefs=getPreferences(MODE_PRIVATE);
    end=prefs.getLong("end",0);remaining=prefs.getLong("remaining",1500000L);
    ScrollView scroll=new ScrollView(this);scroll.setBackgroundColor(PAPER);
    page=new LinearLayout(this);page.setOrientation(LinearLayout.VERTICAL);
    page.setPadding(dp(22),dp(22),dp(22),dp(28));scroll.addView(page);
    scroll.setOnApplyWindowInsetsListener((v,insets)->{
      v.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),
        insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());return insets;
    });
    setContentView(scroll);
    label("Cognexa",32,true);
    action(page,"Open dashboard  →",true,v->visit("/"));
    label("Study tools",19,true);
    String[] names={"AI Companion","Quiz Studio","Revision Planner","My Progress"};
    String[] routes={"/companion","/quiz","/planner","/progress"};
    for(int n=0;n<names.length;n++){
      final String path=routes[n];action(page,names[n],false,v->visit(path));
    }
    label("Focus session",19,true);
    clock=label("25:00",36,true);clock.setGravity(Gravity.CENTER);
    LinearLayout row=new LinearLayout(this);page.addView(row);
    play=action(row,"Start",true,v->{
      if(end>0){remaining=Math.max(0,end-System.currentTimeMillis());end=0;}
      else{if(remaining==0)remaining=1500000L;end=System.currentTimeMillis()+remaining;}
      save();tick.run();
    });
    action(row,"Reset",false,v->{end=0;remaining=1500000L;save();tick.run();});
    label("The timer works offline. Study pages use your browser and need an internet connection.",14,false);
  }
  protected void onResume(){super.onResume();tick.run();}
  protected void onPause(){handler.removeCallbacks(tick);super.onPause();}
}
