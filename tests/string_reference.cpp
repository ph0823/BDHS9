// Teacher-only C++17 reference implementations. Compile separately: -DPROBLEM=N.
#include <iostream>
#include <string>
#include <vector>
using namespace std;
#ifndef PROBLEM
#error Define PROBLEM (1..44)
#endif
int main(){
    string s,t,u; int n,i,j,k,l,r; long long so=0,tong=0,soMax=-1;
    const int p=PROBLEM;
    getline(cin,s); n=(int)s.length();
    if(p==1){cout<<n;}
    else if(p==2){cout<<s[0]<<' '<<s[n-1];}
    else if(p==3){for(i=0;i<n;i+=2)cout<<s[i];}
    else if(p==4){for(i=n-1;i>=0;i--)cout<<s[i];}
    else if(p==5){int m=0;for(char c:s)m=m*10+c-'0';string best="";for(i=0;i<m;i++){getline(cin,t);if(t.length()>best.length())best=t;}cout<<best;}
    else if(p==6||p==10||p==20){getline(cin,t);int dem=0,dau=-1,cuoi=-1;for(i=0;i<n;i++){if(s[i]==t[0]){dem++;if(dau==-1)dau=i;cuoi=i;}else if(p==20)cout<<s[i];}if(p==6)cout<<dem;if(p==10)cout<<dau<<' '<<cuoi;}
    else if(p==7||p==16){for(char c:s)if(c>='0'&&c<='9')so+=(p==7?1:c-'0');cout<<so;}
    else if(p==8){int dem[5]={};for(char c:s){if(c>='A'&&c<='Z')dem[0]++;else if(c>='a'&&c<='z')dem[1]++;else if(c>='0'&&c<='9')dem[2]++;else if(c==' ')dem[3]++;else dem[4]++;}for(i=0;i<5;i++){if(i)cout<<' ';cout<<dem[i];}}
    else if(p==9){int v=0,cnt=0;for(char c:s){if(c>='A'&&c<='Z')c=c-'A'+'a';if(c>='a'&&c<='z'){if(c=='a'||c=='e'||c=='i'||c=='o'||c=='u')v++;else cnt++;}}cout<<v<<' '<<cnt;}
    else if(p==11){bool h=false,th=false,d=false;for(char c:s){if(c>='A'&&c<='Z')h=true;if(c>='a'&&c<='z')th=true;if(c>='0'&&c<='9')d=true;}cout<<(n>=6&&h&&th&&d?"YES":"NO");}
    else if(p==12||p==13||p==14){for(char c:s){if(c>='a'&&c<='z'&&(p==12||p==14))c=c-'a'+'A';else if(c>='A'&&c<='Z'&&(p==13||p==14))c=c-'A'+'a';cout<<c;}}
    else if(p==15){getline(cin,t);for(char &c:s)if(c>='A'&&c<='Z')c=c-'A'+'a';for(char &c:t)if(c>='A'&&c<='Z')c=c-'A'+'a';int m=t.length(),ans=0;i=0;while(i<n&&i<m&&s[i]==t[i])i++;if(i<n&&i<m)ans=s[i]<t[i]?-1:1;else if(n!=m)ans=n<m?-1:1;cout<<ans;}
    else if(p==17){for(char c:s)so=so*10+c-'0';cout<<so;}
    else if(p==18||p==19){if(p==19){for(char c:s)if((c>='A'&&c<='Z')||(c>='a'&&c<='z'))cout<<c;cout<<'\n';}for(char c:s)if(c>='0'&&c<='9')cout<<c;}
    else if(p==21){getline(cin,t);for(char c:s)cout<<(c==t[0]?t[1]:c);}
    else if(p==22){cin>>l>>r;for(i=l;i<=r;i++)cout<<s[i];}
    else if(p==23){cin>>k;cin.ignore();getline(cin,t);for(i=0;i<=n;i++){if(i==k)cout<<t[0];if(i<n)cout<<s[i];}}
    else if(p==24){for(i=0;i<n/2;i++){char c=s[i];s[i]=s[n-1-i];s[n-1-i]=c;}cout<<s;}
    else if(p==25||p==26){if(p==26){for(char c:s)if(c!=' '){if(c>='A'&&c<='Z')c=c-'A'+'a';t+=c;}s=t;n=s.length();}bool ok=true;for(i=0;i<n/2;i++)if(s[i]!=s[n-1-i])ok=false;cout<<(ok?"YES":"NO");}
    else if(p>=27&&p<=32){vector<string> v;for(i=0;i<n;){while(i<n&&s[i]==' ')i++;t="";while(i<n&&s[i]!=' ')t+=s[i++];if(t.length())v.push_back(t);}if(p==27)cout<<v.size();else if(p==31){t="";for(string w:v)if(w.length()>t.length())t=w;cout<<t;}else if(p==30){for(string w:v)cout<<w<<'\n';return 0;}else{int m=v.size();for(i=0;i<m;i++){if(i)cout<<' ';t=v[p==32?m-1-i:i];if(p==29){for(j=0;j<(int)t.length();j++){if(j==0&&t[j]>='a'&&t[j]<='z')t[j]=t[j]-'a'+'A';else if(j>0&&t[j]>='A'&&t[j]<='Z')t[j]=t[j]-'A'+'a';}}cout<<t;}}}
    else if(p>=33&&p<=38){int dem[128]={},seen[128]={};for(unsigned char c:s)dem[c]++;if(p==33){for(i='A';i<='Z';i++)if(dem[i])cout<<(char)i<<' '<<dem[i]<<'\n';return 0;}if(p==34||p==35){int best=-1;for(i='A';i<='Z';i++)if(dem[i]&&(best==-1||(p==34?dem[i]>dem[best]:dem[i]<dem[best])))best=i;cout<<(char)best<<' '<<dem[best];}if(p==36)for(unsigned char c:s){if(dem[c]==1)cout<<c;}if(p==37)for(unsigned char c:s){if(!seen[c]){seen[c]=1;cout<<c;}}if(p==38){getline(cin,t);for(unsigned char c:t)dem[c]--;bool ok=true;for(i=0;i<128;i++)if(dem[i])ok=false;cout<<(ok?"YES":"NO");}}
    else if(p==39||p==40){bool in=false;for(i=0;i<=n;i++){if(i<n&&s[i]>='0'&&s[i]<='9'){in=true;so=so*10+s[i]-'0';}else if(in){tong+=so;if(so>soMax)soMax=so;so=0;in=false;}}cout<<(p==39?tong:soMax);}
    else if(p==41||p==42){getline(cin,t);int m=t.length(),first=-1,dem=0;for(i=0;i+m<=n;i++){j=0;while(j<m&&s[i+j]==t[j])j++;if(j==m){if(first==-1)first=i;dem++;if(p==41)break;}}cout<<(p==41?first:dem);}
    else if(p==43){i=0;while(i<n){j=i+1;while(j<n&&s[j]==s[i])j++;cout<<s[i]<<j-i;i=j;}}
    else if(p==44){i=0;while(i<n){char c=s[i++];int count=0;while(i<n&&s[i]>='0'&&s[i]<='9')count=count*10+s[i++]-'0';for(j=0;j<count;j++)cout<<c;}}
    cout<<'\n';return 0;
}
