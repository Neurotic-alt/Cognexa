package app.cognexaai.study.google;

import android.app.Activity;

import androidx.browser.customtabs.*;
import androidx.browser.trusted.TrustedWebActivityIntentBuilder;
import android.content.*;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.widget.*;
import java.util.Locale;

public final class MainActivity extends Activity {
  private static final Uri HOME=Uri.parse("https://cognexaai.lovable.app/");
  private final Handler handler=new Handler(Looper.getMainLooper());
  private boolean launched, bound;
  private final Runnable fallback=()->open(null);
  private final CustomTabsServiceConnection connection=new CustomTabsServiceConnection(){
    @Override public void onCustomTabsServiceConnected(ComponentName name, CustomTabsClient client){
      if(isFinishing() || launched) return;
      open(client.newSession(new CustomTabsCallback(){}));
    }
    @Override public void onServiceDisconnected(ComponentName name){open(null);}
  };
  private void open(CustomTabsSession session){
    if(launched || isFinishing() || isDestroyed()) return;
    launched=true;
    handler.removeCallbacks(fallback);
    try{
      if(session!=null){
        new TrustedWebActivityIntentBuilder(HOME).build(session).launchTrustedWebActivity(this);
      }else{
        new CustomTabsIntent.Builder().build().launchUrl(this,HOME);
      }
    }catch(ActivityNotFoundException | SecurityException unavailable){
      Toast.makeText(this,"Install or enable a supported browser to sign in.",Toast.LENGTH_LONG).show();
      startActivity(new Intent(this,TimerActivity.class));
    }
    finish();
  }
  @Override public void onCreate(Bundle state){
    super.onCreate(state);
    if("app.cognexaai.TIMER".equals(getIntent().getAction())){
      startActivity(new Intent(this,TimerActivity.class));
      finish();
      return;
    }
    String provider=CustomTabsClient.getPackageName(this,null);
    if(provider!=null) bound=CustomTabsClient.bindCustomTabsService(this,provider,connection);
    if(bound) handler.postDelayed(fallback,3500);
    else open(null);
  }
  @Override protected void onDestroy(){
    handler.removeCallbacks(fallback);
    if(bound) unbindService(connection);
    super.onDestroy();
  }
  public static final class TimerActivity extends Activity {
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
    scroll.setOnApplyWindowInsetsListener((view,insets)->{
      view.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),
          insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
      return insets;
    });
    setContentView(scroll);
    label("Cognexa",32,true);
    action(page,"Return to Cognexa",true,v->finish());
    label("Focus session",19,true);
    clock=label("25:00",36,true);clock.setGravity(Gravity.CENTER);
    LinearLayout row=new LinearLayout(this);page.addView(row);
    play=action(row,"Start",true,v->{
      if(end>0){remaining=Math.max(0,end-System.currentTimeMillis());end=0;}
      else{if(remaining==0)remaining=1500000L;end=System.currentTimeMillis()+remaining;}
      save();tick.run();
    });
    action(row,"Reset",false,v->{end=0;remaining=1500000L;save();tick.run();});
    label("This timer works offline.",14,false);

  }
  protected void onResume(){super.onResume();tick.run();}
  protected void onPause(){handler.removeCallbacks(tick);super.onPause();}
}

}
